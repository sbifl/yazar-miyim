# Yazar Mıyım?

Edebiyat temelli bir yazma, okuma ve konuşma uygulaması. Kullanıcı yazar, sesli okur ya da fotoğraf yükler. Yapay zekâ metnin Tanpınar, Yaşar Kemal, Orhan Pamuk, Dostoyevski, Kafka ve Hugo'dan hangisine benzediğini, yazım hatalarını, okuma ve telaffuz hatalarını, tonlamayı ve duraklamaları değerlendirir.

## GitHub Pages'te yayınlama (ücretsiz, ses özellikleri çalışır)

1. GitHub'da yeni bir depo açın (ör. `yazar-miyim`), **Public** seçin.
2. **Add file → Upload files** ile bu klasördeki her şeyi (`index.html`, `img` klasörü ve diğerleri) sürükleyip bırakın, **Commit changes** deyin.
3. Depoda **Settings → Pages** bölümüne gidin. **Source: Deploy from a branch**, **Branch: main**, klasör **/(root)** seçip **Save** deyin.
4. 1-2 dakika sonra siteniz `https://KULLANICIADINIZ.github.io/yazar-miyim/` adresinde açılır.

GitHub Pages'te konuşarak yazma, sesli okuma, tonlama ve duraklama ölçümü, kaydı dinleme, seslendirme ve tekerlemeler çalışır. Yapay zekâ gerektiren bölümler (ayrıntılı analiz, yazım denetimi, Kalem, gölge yazar, cümle ameliyatı, radyo tiyatrosu, mektuplar) için aşağıdaki sunucu gerekir; sunucu yokken uygulama bunu ekranda belirtir ve ses özellikleri çalışmaya devam eder.

## Dosyalar

| Dosya | Ne işe yarar |
|---|---|
| `index.html` | Uygulamanın tamamı (arayüz, konuşma tanıma, ses analizi, radyo tiyatrosu) |
| `img/` | Yazar fotoğrafları (lisanslar aşağıda) |
| `server.mjs` | Uygulamayı sunan ve yapay zekâ isteklerini Claude API'ye ileten küçük Node.js sunucusu |
| `package.json` | Sunucunun bağımlılığı (`@anthropic-ai/sdk`) |

## Çalıştırma

Node.js 20 veya üstü gerekir.

```bash
npm install
export ANTHROPIC_API_KEY=...      # Claude Console'dan alınan API anahtarı
npm start                         # http://localhost:8080
```

API anahtarı yalnızca sunucuda durur, tarayıcıya hiçbir zaman gönderilmez. Anahtarı koda ya da `index.html` içine yazmayın.

İsteğe bağlı ortam değişkenleri:

- `PORT`: varsayılan 8080
- `CLAUDE_MODEL`: varsayılan `claude-opus-5-5`
- `RATE_PER_MINUTE`: IP başına dakikadaki istek sınırı (varsayılan 20)

## Yayına alma

Sunucu her Node.js barındırma hizmetinde çalışır (Google Cloud Run, Render, Railway, bir VPS…). `ANTHROPIC_API_KEY` değerini hizmetin gizli değişken (secret) ayarına girin.

**HTTPS şarttır:** Tarayıcılar mikrofonu yalnızca `https://` adreslerinde (ve `localhost`'ta) açar. Barındırma hizmetlerinin çoğu HTTPS'i kendiliğinden sağlar.

Arayüzü başka bir yerde (ör. statik bir sitede), sunucuyu başka bir adreste çalıştırıyorsanız `index.html` içinde, ana betikten önce şunu tanımlayın:

```html
<script>window.YAZAR_API='https://sunucunuz.example.com/api/claude'</script>
```

Bu durumda sunucuya CORS başlıkları eklemeniz gerekir.

## Konuşma ve ses özellikleri nerede çalışır?

| Özellik | Kendi sitenizde | Claude içinde |
|---|---|---|
| Konuşarak yazma | Tarayıcının Türkçe konuşma tanıması: Chrome, Edge, Android Chrome, iOS Safari | Claude'un dikte özelliği (masaüstü uygulaması ve Chrome) |
| Tonlama, duraklama, ses perdesi, hız ölçümü | Evet (mikrofon kaydı cihazda analiz edilir, sunucuya gönderilmez) | Hayır (Claude mikrofon kaydına izin vermez) |
| Kaydı geri dinleme | Evet | Hayır |
| Seslendirme, radyo tiyatrosu | Cihazın Türkçe sesleri; ortam sesi ve efektler | Claude sesleri; ortam sesi ve efektler |

Firefox Türkçe konuşma tanımayı desteklemez; kullanıcıya Chrome, Edge ya da Safari önerin. En doğal seslendirme için Windows'ta "Microsoft Emel/Ahmet (Natural)", Android'de Google Türkçe sesleri kullanılır.

## Fotoğraf lisansları

| Yazar | Kaynak | Lisans |
|---|---|---|
| Ahmet Hamdi Tanpınar | TBMM arşivi, 1943 | Kamu malı |
| Orhan Pamuk | David Shankbone, 2009 (kırpıldı) | CC BY 3.0 (atıf zorunlu; uygulamada gösteriliyor) |
| Fyodor Dostoyevski | Vasili Perov, 1872 | Kamu malı |
| Franz Kafka | Fotoğrafçısı bilinmiyor, 1923 | Kamu malı |
| Victor Hugo | Étienne Carjat, 1876 | Kamu malı |
| Yaşar Kemal | Wikimedia Commons'ta serbest lisanslı fotoğraf yok | Baş harfleri gösteriliyor |

Hepsi Wikimedia Commons'tan alındı. Yaşar Kemal için lisans hakkı alınmış bir fotoğrafı `img/yasar.jpg` olarak ekleyip `index.html` içindeki yazar kaydına `foto:'img/yasar.jpg'` ve kaynak bilgisini yazabilirsiniz. Orhan Pamuk yaşayan bir yazardır; fotoğrafını ve adını reklam ya da mağaza görsellerinde kullanmadan önce hukuki görüş alın.
