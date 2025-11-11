using System.Net;                        // Ger tillgång till verktyg som kan hantera text (t.ex. HTML decoding)
using Microsoft.AspNetCore.SignalR;      // Gör att vi kan använda SignalR för realtidskommunikation
using System.Security.Cryptography;      // För att kunna använda kryptering (AES-GCM)
using System.Text;                       // För att kunna jobba med text och konvertera till byte-arrays
using System.Text.Encodings.Web;         // För att kunna sanera text mot skadlig kod (HTML-kodning)

namespace SignalRChat.Hubs
{
    public class ChatHub : Hub 
    {
        //  En metod som tar bort farlig kod och konstiga tecken ur texten
        private static string SanitizeText(string s)
        {
            if (string.IsNullOrWhiteSpace(s)) return string.Empty; // Om texten är tom, returnera tom sträng

            s = WebUtility.HtmlDecode(s.Trim());                   // Gör om t.ex. "&auml;" till "ä"
            s = s.Replace("<", "").Replace(">", "");               // Tar bort HTML-taggar < och >
            return s.Length > 500 ? s[..500] : s;                  // Max 500 tecken – tar bort resten
        }

        //  En gemensam hemlig kod (lösenfras) som används för att skapa krypteringsnyckeln
        private const string Passphrase = "demo-chat-passphrase-2025-change-me";

        // Skapar en 32-byte nyckel från lösenfrasen med SHA-256 (så den matchar klientens nyckel)
        private static readonly byte[] AesKey =
            SHA256.HashData(Encoding.UTF8.GetBytes(Passphrase));

        //  1) En enkel metod som skickar meddelanden utan kryptering (för test)
        public async Task SendMessage(string user, string message)
        {
            var safeUser = SanitizeText(user);    // Rensar användarnamnet
            var safeMsg  = SanitizeText(message); // Rensar meddelandet

            // Skickar det sanerade meddelandet till ALLA anslutna klienter
            await Clients.All.SendAsync("ReceiveMessage", safeUser, safeMsg);
        }

        //  2) En metod som tar emot krypterade meddelanden från klienten
        public async Task SendEncrypted(string user, string ivBase64, string cipherBase64)
        {
            // Gör om Base64-strängar till byte-arrays (så att AES kan använda dem)
            var iv = Convert.FromBase64String(ivBase64);              // Slumpad startdata från klienten
            var cipherWithTag = Convert.FromBase64String(cipherBase64); // Själva krypterade texten

            // AES-GCM behöver delas upp i två delar: själva texten (cipher) och säkerhetskoden (tag)
            const int tagLength = 16;
            var cipher = cipherWithTag[..(cipherWithTag.Length - tagLength)];
            var tag = cipherWithTag[(cipherWithTag.Length - tagLength)..];

            // Här skapas plats för den avkrypterade texten (plaintext)
            var plaintextBytes = new byte[cipher.Length];

            // Använder AES-GCM för att dekryptera meddelandet (göra det läsbart igen)
            using (var aes = new AesGcm(AesKey))
            {
                aes.Decrypt(iv, cipher, tag, plaintextBytes);
            }

            // Gör om byte-data till vanlig text
            var message = Encoding.UTF8.GetString(plaintextBytes);

            // Rensar användarnamn och text från farliga tecken innan vi visar det
            var safeUser = SanitizeText(user);
            var safeMsg  = SanitizeText(message);

            // Skickar det rensade meddelandet till alla klienter
            await Clients.All.SendAsync("ReceiveMessage", safeUser, safeMsg);
        }
    }
}
