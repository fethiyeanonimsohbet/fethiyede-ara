#!/usr/bin/env node
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');

const VERSION_JSON_PATH = path.join(ROOT_DIR, 'version.json');
const PACKAGE_JSON_PATH = path.join(ROOT_DIR, 'package.json');
const BUILD_GRADLE_PATH = path.join(ROOT_DIR, 'android', 'app', 'build.gradle');
const APP_VERSION_TS_PATH = path.join(ROOT_DIR, 'src', 'constants', 'appVersion.ts');

const TRACKED_RELATIVE_FILES = [
  'version.json',
  'package.json',
  'android/app/build.gradle',
  'src/constants/appVersion.ts',
];

function parseSemver(versionStr) {
  const raw = String(versionStr || '').trim();
  const match = raw.match(/^(\d+)\.(\d+)(?:\.(\d+))?$/);
  if (!match) {
    throw new Error(`Invalid semantic version "${versionStr}". Expected MAJOR.MINOR.PATCH.`);
  }
  return [Number(match[1]), Number(match[2]), Number(match[3] ?? 0)];
}

function formatSemver([major, minor, patch]) {
  return `${major}.${minor}.${patch}`;
}

function compareSemver(a, b) {
  const pa = parseSemver(a);
  const pb = parseSemver(b);
  for (let i = 0; i < 3; i += 1) {
    if (pa[i] !== pb[i]) {
      return pa[i] - pb[i];
    }
  }
  return 0;
}

function maxSemver(candidates) {
  let best = null;
  for (const candidate of candidates) {
    if (!candidate) continue;
    try {
      const normalized = formatSemver(parseSemver(candidate));
      if (!best || compareSemver(normalized, best) > 0) {
        best = normalized;
      }
    } catch {
      // Ignore malformed candidate
    }
  }
  return best;
}

function incrementPatch(versionStr) {
  const [major, minor, patch] = parseSemver(versionStr);
  return formatSemver([major, minor, patch + 1]);
}

function readJsonFile(filePath) {
  return JSON.parse(fs.readFileSync(filePath, 'utf8'));
}

function writeFileIfChanged(filePath, nextContent) {
  const prevContent = fs.existsSync(filePath) ? fs.readFileSync(filePath, 'utf8') : null;
  if (prevContent === nextContent) {
    return false;
  }
  fs.writeFileSync(filePath, nextContent, 'utf8');
  return true;
}

function readVersionManifestFromText(text) {
  const data = JSON.parse(text);
  const versionName = formatSemver(parseSemver(data.versionName));
  const versionCode = Number(data.versionCode);
  const lastBuiltVersionCode = Number(data.lastBuiltVersionCode ?? 0);

  if (!Number.isInteger(versionCode) || versionCode < 1) {
    throw new Error(`Invalid versionCode in version.json: ${data.versionCode}`);
  }
  if (!Number.isInteger(lastBuiltVersionCode) || lastBuiltVersionCode < 0) {
    throw new Error(`Invalid lastBuiltVersionCode in version.json: ${data.lastBuiltVersionCode}`);
  }

  return { versionName, versionCode, lastBuiltVersionCode };
}

function readLocalManifest() {
  if (!fs.existsSync(VERSION_JSON_PATH)) {
    throw new Error(`Missing version manifest at ${VERSION_JSON_PATH}`);
  }
  return readVersionManifestFromText(fs.readFileSync(VERSION_JSON_PATH, 'utf8'));
}

function parseGradleVersion(gradleText) {
  const codeMatch = gradleText.match(/^\s*versionCode\s+(\d+)\s*$/m);
  const nameMatch = gradleText.match(/^\s*versionName\s+["']([^"']+)["']\s*$/m);
  return {
    versionCode: codeMatch ? Number(codeMatch[1]) : 0,
    versionName: nameMatch ? nameMatch[1] : null,
  };
}

function syncAllFiles({ versionName, versionCode, lastBuiltVersionCode }) {
  const normalizedName = formatSemver(parseSemver(versionName));
  const changed = [];

  // 1. version.json
  const nextManifestText =
    JSON.stringify(
      {
        versionName: normalizedName,
        versionCode,
        lastBuiltVersionCode,
      },
      null,
      2
    ) + '\n';
  if (writeFileIfChanged(VERSION_JSON_PATH, nextManifestText)) {
    changed.push('version.json');
  }

  // 2. package.json
  const pkg = readJsonFile(PACKAGE_JSON_PATH);
  if (pkg.version !== normalizedName) {
    pkg.version = normalizedName;
    if (writeFileIfChanged(PACKAGE_JSON_PATH, JSON.stringify(pkg, null, 2) + '\n')) {
      changed.push('package.json');
    }
  }

  // 3. android/app/build.gradle
  const gradleRaw = fs.readFileSync(BUILD_GRADLE_PATH, 'utf8');
  if (!/^\s*versionCode\s+\d+\s*$/m.test(gradleRaw) || !/^\s*versionName\s+["'][^"']+["']\s*$/m.test(gradleRaw)) {
    throw new Error('Could not locate versionCode/versionName inside android/app/build.gradle');
  }
  const gradleUpdated = gradleRaw
    .replace(/^(\s*versionCode\s+)\d+(\s*)$/m, `$1${versionCode}$2`)
    .replace(/^(\s*versionName\s+)["'][^"']+["'](\s*)$/m, `$1"${normalizedName}"$2`);
  if (writeFileIfChanged(BUILD_GRADLE_PATH, gradleUpdated)) {
    changed.push('android/app/build.gradle');
  }

  // 4. src/constants/appVersion.ts
  const tsContent = [
    '// Auto-synced by scripts/version-manager.mjs from version.json',
    `export const APP_VERSION_NAME = '${normalizedName}';`,
    `export const APP_VERSION_CODE = ${versionCode};`,
    'export const APP_VERSION_LABEL = `v${APP_VERSION_NAME} (${APP_VERSION_CODE})`;',
    '',
  ].join('\n');
  if (writeFileIfChanged(APP_VERSION_TS_PATH, tsContent)) {
    changed.push('src/constants/appVersion.ts');
  }

  return changed;
}

function execGit(args, options = {}) {
  try {
    const stdout = execFileSync('git', args, {
      cwd: ROOT_DIR,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
      ...options,
    });
    return { ok: true, stdout: stdout.trim(), stderr: '' };
  } catch (err) {
    return {
      ok: false,
      stdout: err.stdout ? String(err.stdout).trim() : '',
      stderr: err.stderr ? String(err.stderr).trim() : err.message,
    };
  }
}

function isGitRepo() {
  return execGit(['rev-parse', '--is-inside-work-tree']).ok;
}

function hasOriginRemote() {
  return execGit(['remote', 'get-url', 'origin']).ok;
}

function collectRemoteAndTagState() {
  let remoteManifest = null;
  let remoteGradle = { versionCode: 0, versionName: null };
  let maxTagCode = 0;
  let maxTagVersionName = null;

  if (!isGitRepo()) {
    return { remoteManifest, remoteGradle, maxTagCode, maxTagVersionName };
  }

  if (hasOriginRemote()) {
    execGit(['fetch', 'origin', 'main', '--tags', '--force']);
    const remoteJsonRes = execGit(['show', 'origin/main:version.json']);
    if (remoteJsonRes.ok && remoteJsonRes.stdout) {
      try {
        remoteManifest = readVersionManifestFromText(remoteJsonRes.stdout);
      } catch {
        // Ignore invalid remote version.json
      }
    }
    const remoteGradleRes = execGit(['show', 'origin/main:android/app/build.gradle']);
    if (remoteGradleRes.ok && remoteGradleRes.stdout) {
      remoteGradle = parseGradleVersion(remoteGradleRes.stdout);
    }
  }

  const tagListRes = execGit(['tag', '-l', 'android-vc-*']);
  if (tagListRes.ok && tagListRes.stdout) {
    for (const tag of tagListRes.stdout.split(/\r?\n/)) {
      const m = tag.trim().match(/^android-vc-(\d+)(?:-v(\d+\.\d+\.\d+))?$/);
      if (!m) continue;
      const code = Number(m[1]);
      const name = m[2] ?? null;
      if (Number.isInteger(code) && code > maxTagCode) {
        maxTagCode = code;
      }
      if (name) {
        maxTagVersionName = maxSemver([maxTagVersionName, name]);
      }
    }
  }

  return { remoteManifest, remoteGradle, maxTagCode, maxTagVersionName };
}

function writeGitHubOutputs({ versionName, versionCode, bumped }) {
  if (process.env.GITHUB_ENV) {
    fs.appendFileSync(
      process.env.GITHUB_ENV,
      `APP_VERSION_NAME=${versionName}\nAPP_VERSION_CODE=${versionCode}\n`,
      'utf8'
    );
  }
  if (process.env.GITHUB_OUTPUT) {
    fs.appendFileSync(
      process.env.GITHUB_OUTPUT,
      `version_name=${versionName}\nversion_code=${versionCode}\nbumped=${bumped ? 'true' : 'false'}\n`,
      'utf8'
    );
  }
}

function cmdStatus() {
  const manifest = readLocalManifest();
  const gradle = parseGradleVersion(fs.readFileSync(BUILD_GRADLE_PATH, 'utf8'));
  const pkg = readJsonFile(PACKAGE_JSON_PATH);
  console.log(
    JSON.stringify(
      {
        versionJson: manifest,
        packageJsonVersion: pkg.version,
        gradle,
      },
      null,
      2
    )
  );
}

function cmdSync() {
  const manifest = readLocalManifest();
  const changed = syncAllFiles(manifest);
  console.log(
    `Synced version ${manifest.versionName} (${manifest.versionCode}). Updated: ${
      changed.length ? changed.join(', ') : 'none (already in sync)'
    }`
  );
}

function cmdBump() {
  const manifest = readLocalManifest();
  const next = {
    versionName: incrementPatch(manifest.versionName),
    versionCode: manifest.versionCode + 1,
    lastBuiltVersionCode: manifest.lastBuiltVersionCode,
  };
  const changed = syncAllFiles(next);
  console.log(
    `Bumped version ${manifest.versionName} (${manifest.versionCode}) -> ${next.versionName} (${next.versionCode}). Updated: ${changed.join(', ')}`
  );
}

function cmdPrepare(ciMode) {
  const local = readLocalManifest();
  const localGradle = parseGradleVersion(fs.readFileSync(BUILD_GRADLE_PATH, 'utf8'));
  const { remoteManifest, remoteGradle, maxTagCode, maxTagVersionName } = ciMode
    ? collectRemoteAndTagState()
    : { remoteManifest: null, remoteGradle: { versionCode: 0, versionName: null }, maxTagCode: 0, maxTagVersionName: null };

  const maxBuiltCode = Math.max(
    local.lastBuiltVersionCode,
    remoteManifest?.lastBuiltVersionCode ?? 0,
    maxTagCode
  );

  const highestDeclaredCode = Math.max(
    local.versionCode,
    remoteManifest?.versionCode ?? 0,
    localGradle.versionCode,
    remoteGradle.versionCode,
    maxTagCode
  );

  const highestVersionName = maxSemver([
    local.versionName,
    remoteManifest?.versionName,
    localGradle.versionName,
    remoteGradle.versionName,
    maxTagVersionName,
  ]);

  let targetCode;
  let targetName;
  let bumped;

  if (highestDeclaredCode > maxBuiltCode) {
    targetCode = highestDeclaredCode;
    targetName = highestVersionName;
    bumped = false;
  } else {
    targetCode = maxBuiltCode + 1;
    targetName = incrementPatch(highestVersionName);
    bumped = true;
  }

  const nextState = {
    versionName: targetName,
    versionCode: targetCode,
    lastBuiltVersionCode: maxBuiltCode,
  };

  const changed = syncAllFiles(nextState);
  writeGitHubOutputs({ versionName: targetName, versionCode: targetCode, bumped });

  console.log(
    `Prepared build version: ${targetName} (versionCode ${targetCode}, lastBuilt ${maxBuiltCode}, bumped=${bumped}). Files updated: ${
      changed.length ? changed.join(', ') : 'none'
    }`
  );
}

function ensureGitBotIdentity() {
  if (!execGit(['config', 'user.name']).stdout) {
    execGit(['config', 'user.name', 'github-actions[bot]']);
  }
  if (!execGit(['config', 'user.email']).stdout) {
    execGit(['config', 'user.email', '41898282+github-actions[bot]@users.noreply.github.com']);
  }
}

function cmdFinalize(ciMode) {
  const local = readLocalManifest();
  const envCode = Number(process.env.APP_VERSION_CODE || 0);
  const envName = process.env.APP_VERSION_NAME || '';

  const targetCode = Math.max(local.versionCode, Number.isInteger(envCode) ? envCode : 0);
  const targetName = maxSemver([local.versionName, envName]) || local.versionName;
  const tagName = `android-vc-${targetCode}-v${targetName}`;

  if (!ciMode) {
    const nextState = {
      versionName: targetName,
      versionCode: targetCode,
      lastBuiltVersionCode: Math.max(local.lastBuiltVersionCode, targetCode),
    };
    syncAllFiles(nextState);
    console.log(`Finalized local manifest at ${targetName} (${targetCode}).`);
    return;
  }

  if (!isGitRepo() || !hasOriginRemote()) {
    throw new Error('finalize --ci requires a git repository with an origin remote.');
  }

  ensureGitBotIdentity();

  const maxAttempts = 3;
  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    const fetchRes = execGit(['fetch', 'origin', 'main', '--tags', '--force']);
    if (!fetchRes.ok) {
      throw new Error(`git fetch origin main failed: ${fetchRes.stderr}`);
    }

    const checkoutRes = execGit(['checkout', '-f', '-B', 'release-version-sync', 'origin/main']);
    if (!checkoutRes.ok) {
      throw new Error(`git checkout origin/main failed: ${checkoutRes.stderr}`);
    }

    const finalState = {
      versionName: targetName,
      versionCode: targetCode,
      lastBuiltVersionCode: targetCode,
    };
    syncAllFiles(finalState);

    const addRes = execGit(['add', ...TRACKED_RELATIVE_FILES]);
    if (!addRes.ok) {
      throw new Error(`git add failed: ${addRes.stderr}`);
    }

    const diffCheck = execGit(['diff', '--cached', '--quiet']);
    if (!diffCheck.ok) {
      const commitRes = execGit([
        'commit',
        '-m',
        `chore(release): record Android version ${targetName} (${targetCode}) [skip ci]`,
      ]);
      if (!commitRes.ok) {
        throw new Error(`git commit failed: ${commitRes.stderr}`);
      }
    }

    const tagExists = execGit(['rev-parse', '-q', '--verify', `refs/tags/${tagName}`]).ok;
    if (!tagExists) {
      const tagRes = execGit(['tag', '-a', tagName, '-m', `Android build ${targetName} (${targetCode})`]);
      if (!tagRes.ok) {
        throw new Error(`git tag failed: ${tagRes.stderr}`);
      }
    }

    const pushBranchRes = execGit(['push', 'origin', 'HEAD:refs/heads/main']);
    if (pushBranchRes.ok) {
      const pushTagRes = execGit(['push', 'origin', `refs/tags/${tagName}`]);
      if (!pushTagRes.ok) {
        throw new Error(`git push tag ${tagName} failed: ${pushTagRes.stderr}`);
      }
      console.log(`Persisted ${targetName} (${targetCode}) and tag ${tagName} to origin/main.`);
      return;
    }

    console.warn(`Push attempt ${attempt}/${maxAttempts} failed (${pushBranchRes.stderr}). Retrying...`);
  }

  throw new Error('Failed to push persisted version state to origin/main after 3 attempts.');
}

const [, , command = 'status', ...flags] = process.argv;
const ciMode = flags.includes('--ci');

switch (command) {
  case 'status':
    cmdStatus();
    break;
  case 'sync':
    cmdSync();
    break;
  case 'bump':
    cmdBump();
    break;
  case 'prepare':
    cmdPrepare(ciMode);
    break;
  case 'finalize':
    cmdFinalize(ciMode);
    break;
  default:
    console.error(`Unknown command "${command}". Use: status | sync | bump | prepare [--ci] | finalize [--ci]`);
    process.exit(1);
}
