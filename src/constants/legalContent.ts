export interface LegalSection {
  title: string;
  paragraphs: string[];
}

export const LEGAL_CONTACT_EMAIL = 'fethiyedeara@gmail.com';

export const TERMS_INTRO =
  'Bu Kullanım Şartları, Fethiyede Ara uygulamasını kullanan tüm üyeler ve ziyaretçiler için geçerli kullanım kurallarını düzenler.';

export const TERMS_SECTIONS: LegalSection[] = [
  {
    title: '1. Platformun Amacı ve Kapsamı',
    paragraphs: [
      'Fethiyede Ara; Fethiye ve çevresindeki kullanıcıların ikinci el ve yeni ürün ilanlarını paylaşabildiği, ilanları inceleyip uygulama içi mesajlaşma üzerinden doğrudan iletişim kurabildiği yerel bir ilan platformudur.',
      'Platform yalnızca yerel ilanların yayınlanması ve alıcı ile satıcı arasında ilk iletişimin sağlanması amacıyla sunulur.',
    ],
  },
  {
    title: '2. Doğru Bilgi ve Gerçek Fotoğraf Paylaşma Sorumluluğu',
    paragraphs: [
      'Kullanıcılar ilan oluştururken ve güncellerken ilan başlığı, açıklama, fiyat, ürün durumu (ikinci el veya sıfır), kategori ve ilçe/mahalle bilgilerini gerçeğe uygun, açık ve doğru şekilde girmekle yükümlüdür.',
      'İlanlara eklenen fotoğraflar ve profil fotoğrafları gerçek, güncel ve kullanıcının paylaşma yetkisine sahip olduğu görseller olmalıdır. Ürünü temsil etmeyen temsili, stok veya aldatıcı görseller paylaşılamaz.',
    ],
  },
  {
    title: '3. Yasaklı, Sahte ve Hak İhlali İçeren İlanlar',
    paragraphs: [
      'Sahte, yanıltıcı, hukuka aykırı, çalıntı, kaçak, ruhsata veya satış yasağına tabi ürünlere ilişkin ilanların paylaşılması kesinlikle yasaktır.',
      'Başkalarının telif hakkı, marka hakkı, kişilik hakları veya fikri mülkiyet haklarını ihlal eden içerik ve görseller Fethiyede Ara üzerinde yayınlanamaz.',
    ],
  },
  {
    title: '4. İletişim ve Alışveriş Sorumluluğu',
    paragraphs: [
      'Kullanıcılar arasındaki tüm mesajlaşmalar, fiyat pazarlıkları, ürün kontrolü, buluşma, teslimat ve alışveriş kararları tamamen ilgili alıcı ve satıcının kendi sorumluluğundadır.',
      'Fethiyede Ara, kullanıcılar arasında yapılan görüşmelerin, verilen sözlerin veya gerçekleşen alışverişlerin doğruluğunu, kalitesini ya da güvenliğini garanti etmez.',
    ],
  },
  {
    title: '5. Ödeme, Sipariş, Kargo ve Aracılık Hizmetinin Bulunmaması',
    paragraphs: [
      'Fethiyede Ara bir e-ticaret sitesi değildir. Uygulama içerisinde ödeme alma, sepet, sipariş oluşturma, kargo takibi, güvenli ödeme havuzu veya komisyon sistemi bulunmaz.',
      'Platform, alım-satım işlemlerine taraf, temsilci veya aracı konumunda değildir.',
    ],
  },
  {
    title: '6. Hakaret, Tehdit, Taciz, Dolandırıcılık ve Spam Yasağı',
    paragraphs: [
      'Uygulama içi mesajlaşmalarda, ilan metinlerinde ve şikâyet bildirimlerinde hakaret, küfür, tehdit, taciz, nefret söylemi, dolandırıcılık girişimi, yanıltıcı bağlantı paylaşımı veya tekrarlayan istenmeyen mesaj (spam) gönderimi yasaktır.',
      'Kullanıcılar rahatsızlık veren kişileri sohbet ekranından engelleyebilir ve şikâyet mekanizması üzerinden platform yönetimine bildirebilir.',
    ],
  },
  {
    title: '7. Yönetici İncelemesi, Onay, Ret ve Kaldırma Süreci',
    paragraphs: [
      'Oluşturulan veya düzenlenen her ilan önizleme aşamasının ardından yönetici incelemesine alınır ve inceleme süresince bekleyen (pending) durumunda kalır. İlanlar yalnızca yönetici onayından sonra genel listede yayınlanır.',
      'Android uygulamasında ilan gönderimi aşamasında ödüllü reklam adımı uygulanabilir; reklamın izlenmesi yalnızca ilan gönderme akışının bir parçasıdır ve ilanın otomatik olarak onaylanacağı anlamına gelmez.',
      'Kurallara aykırı, eksik veya uygunsuz bulunan ilanlar yönetici tarafından reddedilebilir, düzenleme istenebilir veya yayından kaldırılabilir.',
    ],
  },
  {
    title: '8. Hesap Güvenliği ve Bilgilerin Korunması',
    paragraphs: [
      'Kullanıcılar kayıt sırasında belirledikleri e-posta ve şifre bilgilerini gizli tutmakla, şifrelerini üçüncü kişilerle paylaşmamakla ve hesapları üzerinden yapılan tüm işlemlerin güvenliğini korumakla sorumludur.',
      'Hesabınıza yetkisiz erişim olduğundan şüphelenmeniz halinde şifrenizi Gizlilik ve Güvenlik ayarlarından derhal değiştirmeli ve durumu destek ekibine bildirmelisiniz.',
    ],
  },
  {
    title: '9. İhlal Durumunda İlan Kaldırma ve Hesap Kısıtlama Yetkisi',
    paragraphs: [
      'Bu Kullanım Şartları’na, yürürlükteki mevzuata veya topluluk güvenliğine aykırı hareket edilmesi halinde Fethiyede Ara yönetimi ilgili ilanı önceden bildirimde bulunmaksızın reddetme, yayından kaldırma ve ilgili hesabı geçici veya kalıcı olarak kısıtlama hakkını saklı tutar.',
    ],
  },
  {
    title: '10. Hesap Silme ve Destek Alma Hakları',
    paragraphs: [
      'Kullanıcılar diledikleri zaman Ayarlar > Gizlilik ve Güvenlik > Hesabı Sil adımını izleyerek hesaplarını kalıcı olarak silebilirler.',
      `Kullanım kuralları, ilan inceleme süreçleri, kullanıcı şikâyetleri veya teknik destek konularında ${LEGAL_CONTACT_EMAIL} adresi üzerinden bizimle iletişime geçebilirsiniz.`,
    ],
  },
];

export const PRIVACY_INTRO =
  'Bu Gizlilik Politikası, Fethiyede Ara uygulamasında hangi verilerin hangi teknik altyapı üzerinden işlendiğini ve kullanıcı haklarını açıklar.';

export const PRIVACY_SECTIONS: LegalSection[] = [
  {
    title: '1. Toplanan Hesap Bilgileri',
    paragraphs: [
      'Hesap oluşturma sırasında benzersiz kullanıcı adınız, ad-soyad bilginiz ve e-posta adresiniz toplanır.',
      'Ad-soyad ve e-posta adresiniz yalnızca hesap yönetimi ve doğrulama amacıyla gizli profil alanında tutulur; diğer kullanıcılara ilanlarda ve sohbetlerde yalnızca kullanıcı adınız gösterilir.',
    ],
  },
  {
    title: '2. İlan Bilgileri, İlan Fotoğrafları ve Profil Fotoğrafları',
    paragraphs: [
      'Oluşturduğunuz ilanlara ait başlık, açıklama, fiyat, ürün durumu, kategori, seçtiğiniz ilçe/mahalle bilgisi ve yüklediğiniz ilan fotoğrafları ile profilinize eklediğiniz profil fotoğrafı uygulama içinde işlenir.',
      'Onaylanan ilanlar ve ilgili ilan fotoğrafları platformdaki diğer kullanıcılar tarafından görüntülenebilir.',
    ],
  },
  {
    title: '3. Mesajlaşma ve Bildirim Verileri',
    paragraphs: [
      'İlan sahipleri ve alıcılar arasında gönderilen uygulama içi mesajlar, okundu/iletişim tercihleri, engellenen kullanıcı kayıtları, şikâyet bildirimleri, kullanıcı bazlı sohbet silme/gizleme kayıtları ve uygulama içi bildirim kayıtları (ilan durumu, yeni mesaj vb.) işlenir.',
      'Ayrıca oturum ve uygulama tercihleri (örneğin "Beni hatırla" e-posta tercihi, bildirim tercihleri, favori ilan kimlikleri ve görüntüleme geçmişi) cihazınızdaki yerel depolamada (localStorage) saklanabilir.',
    ],
  },
  {
    title: '4. Firebase Authentication, Cloud Firestore ve Firebase Storage Kullanımı',
    paragraphs: [
      'Fethiyede Ara; kullanıcı girişi, kayıt ve şifre sıfırlama işlemleri için Firebase Authentication altyapısını kullanır.',
      'Hesap kayıtları, ilan verileri, mesajlaşma kayıtları, bildirimler, şikâyetler ve kullanıcı ayarları Cloud Firestore veritabanında; yüklenen ilan ve profil fotoğrafları ise Firebase Storage üzerinde saklanır.',
    ],
  },
  {
    title: '5. Google AdMob Banner ve Ödüllü Reklam Entegrasyonu',
    paragraphs: [
      'Android uygulamasında reklam gösterimi için Google AdMob SDK (@capacitor-community/admob) aracılığıyla banner reklamlar ve ilan yayınlama aşamasında ödüllü reklamlar sunulur.',
      'Google AdMob, reklamların yüklenmesi, gösterilmesi, performans ölçümü ve kötüye kullanımın önlenmesi amacıyla cihaz/reklam tanımlayıcıları, IP adresi, ağ bilgileri ve reklam etkileşim verilerini kendi gizlilik politikaları çerçevesinde işleyebilir.',
    ],
  },
  {
    title: '6. Verilerin Kullanım Amaçları',
    paragraphs: [
      'İşlenen veriler; kullanıcı hesabının oluşturulması ve doğrulanması, ilanların yayınlanması ve yönetici moderasyonunun yürütülmesi, alıcı-satıcı mesajlaşmasının sağlanması, engelleme ve şikâyet mekanizmalarıyla güvenliğin korunması, bildirimlerin iletilmesi ve Android uygulamasında reklam gösteriminin sağlanması amaçlarıyla kullanılır.',
    ],
  },
  {
    title: '7. Hizmet Sağlayıcılarla Paylaşım ve Yurt Dışı Veri Aktarımı',
    paragraphs: [
      'Uygulamanın teknik altyapısı Google LLC tarafından sağlanan Firebase (Authentication, Cloud Firestore, Firebase Storage) ve Google AdMob servisleri üzerine kuruludur.',
      'Bu servislerin küresel bulut altyapısı kullanması nedeniyle kişisel verileriniz ve teknik uygulama verileri yurt dışındaki sunuculara aktarılabilir, bu sunucularda işlenebilir ve saklanabilir.',
      'Onaylanan ilan içerikleri ve kullanıcı adınız uygulamanın doğası gereği diğer kullanıcılar tarafından görülebilir; bunun dışında özel iletişim ve hesap bilgileriniz yetkisiz üçüncü kişilerle paylaşılmaz.',
    ],
  },
  {
    title: '8. Hesap Silme, Veri Silme ve Kullanıcı Hakları (KVKK md. 11)',
    paragraphs: [
      'Uygulama içindeki Ayarlar > Gizlilik ve Güvenlik > Hesabı Sil bölümünden hesabınızı, aktif ilanlarınızı, yüklediğiniz görselleri ve özel profil/ayar kayıtlarınızı silebilirsiniz. Sohbet silme işlemi ise kullanıcı bazlı olarak kendi hesabınızdan sohbet geçmişini kaldırır.',
      '6698 sayılı Kişisel Verilerin Korunması Kanunu (KVKK) kapsamında; kişisel verilerinizin işlenip işlenmediğini öğrenme, işlenmişse bilgi talep etme, işlenme amacını ve amacına uygun kullanılıp kullanılmadığını öğrenme, yurt içi veya yurt dışında aktarıldığı üçüncü kişileri bilme, eksik veya yanlış işlenmişse düzeltilmesini isteme, KVKK md. 7 çerçevesinde silinmesini veya yok edilmesini talep etme, düzeltme/silme işlemlerinin aktarılan üçüncü kişilere bildirilmesini isteme, münhasıran otomatik sistemlerle analiz sonucu aleyhinize bir sonucun ortaya çıkmasına itiraz etme ve kanuna aykırı işleme nedeniyle zarara uğramanız hâlinde zararın giderilmesini talep etme haklarına sahipsiniz.',
    ],
  },
  {
    title: '9. Veri Güvenliği, Saklama Süreleri ve Tamamlanması Gereken Hususlar',
    paragraphs: [
      'Verileriniz HTTPS/TLS şifreli iletişim, Firebase Authentication kimlik doğrulaması ve Firestore/Storage güvenlik kuralları ile yetkisiz erişime karşı korunur.',
      'Önemli Hukuki Not: Bu metin uygulama içi gizlilik bilgilendirmesi niteliğindedir ve tek başına 6698 sayılı KVKK’nın 10. maddesi kapsamındaki resmi Aydınlatma Yükümlülüğü metninin yerine geçmez.',
      'Veri sorumlusunun resmi hukuki kimliği (unvan, açık adres ve iletişim/mersis bilgileri) ile veri kategorilerine göre kesin saklama ve imha süreleri henüz bu metne işlenmemiş olup, yayın öncesinde veri sorumlusu tarafından ayrıca tamamlanması gereken hususlardır.',
    ],
  },
  {
    title: '10. İletişim',
    paragraphs: [
      `Gizlilik politikası, kişisel veri talepleriniz, veri silme başvurularınız veya KVKK kapsamındaki haklarınızı kullanmak için ${LEGAL_CONTACT_EMAIL} adresine e-posta gönderebilirsiniz.`,
    ],
  },
];
