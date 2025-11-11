# 🗨️ SignalR Chat App – Ahmed Hassan

En enkel realtidschatt byggd med **.NET 9** och **SignalR**.  
Applikationen gör det möjligt för flera användare att ansluta och skicka meddelanden i realtid via WebSockets.  
Utvecklad av **Ahmed Hassan**.

---

## 🚀 Funktioner

- Realtidskommunikation via **SignalR** (WebSockets med fallback)
- Flera användare kan chatta samtidigt
- Användarnamn krävs för att skicka meddelanden
- Krypterad kommunikation med **HTTPS (TLS)**  
- Enkel sanitering av meddelanden för att förhindra **XSS**
- Kod dokumenterad med kommentarer

---

## 🧠 Teknisk översikt

- **Backend:** ASP.NET Core (.NET 9)  
- **SignalR Hub:** Hanterar realtidsmeddelanden  
- **Frontend:** HTML + JavaScript (SignalR-klient)
- **Säkerhet:** TLS (self-signed certifikat) + grundläggande meddelandekryptering (AES-GCM)

---

## 🧩 Projektstruktur

