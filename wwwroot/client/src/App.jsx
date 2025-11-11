import { useEffect, useRef, useState } from "react";      
import * as signalR from "@microsoft/signalr";            
import DOMPurify from "dompurify";                         // Rensar text mot XSS (skadlig HTML/JS)

// ---------- Kryptering: gemensam lösenfras (måste matcha servern) ----------
const PASSPHRASE = "demo-chat-passphrase-2025-change-me";

// Skapar en AES-nyckel (32 byte) från lösenfrasen med SHA-256
async function getKey() {
  const enc = new TextEncoder();                           // Gör om sträng → bytes
  const hash = await crypto.subtle.digest("SHA-256", enc.encode(PASSPHRASE)); // Hasha passfrasen
  return crypto.subtle.importKey("raw", hash, "AES-GCM", false, ["encrypt"]); // Importera som AES-GCM-nyckel
}

// Hjälp: bytes - Base64 (så vi kan skicka som text)
function toBase64(bytes) {
  return btoa(String.fromCharCode(...new Uint8Array(bytes)));
}

// ----------------------- Huvudkomponenten (chatten) -----------------------
export default function App() {
  const [connection, setConnection] = useState(null);      // Lagrar SignalR-anslutningen
  const [messages, setMessages] = useState([]);            // Lista över mottagna meddelanden
  const [user, setUser] = useState("");                    // Ditt namn
  const [message, setMessage] = useState("");              // Din nuvarande meddelandetext
  const messagesEndRef = useRef(null);                     // Ref för automatisk scroll till slutet

  // Körs en gång: skapa SignalR-anslutningen och lyssna på inkommande meddelanden
  useEffect(() => {
    // Bygg upp kopplingen till serverns hub på /chathub
    const conn = new signalR.HubConnectionBuilder()
      .withUrl("/chathub")                                 // URL till server-hubben
      .withAutomaticReconnect()                            // Försök återansluta om uppkopplingen tappar
      .configureLogging(signalR.LogLevel.Information)      // Logga info till konsolen
      .build();                                            // Skapa anslutningsobjektet

    // Starta anslutningen
    conn
      .start()
      .then(() => {
        console.log("Connected to hub");                   // Bekräftelse i konsolen
        console.log("Transport =", conn.transport?.name);  // (Kan vara undefined i nyare klienter)
      })
      .catch((err) => console.error("SignalR error:", err));

    // När servern skickar ut ett meddelande ("ReceiveMessage") – lägg till i listan
    conn.on("ReceiveMessage", (u, msg) => {
      const safeUser = DOMPurify.sanitize(u);              // Rensa användarnamn (XSS-skydd)
      const safeMsg = DOMPurify.sanitize(msg);             // Rensa texten (XSS-skydd)
      const time = new Date().toLocaleTimeString(          // Skapa enkel tidsstämpel HH:MM
        [],
        { hour: '2-digit', minute: '2-digit' }
      );
      
      setMessages((prev) => [...prev, { user: safeUser, text: safeMsg, time }]);
    });

    setConnection(conn);                                   // Spara anslutningen i state

    return () => conn.stop();                              
  }, []);                                                  
  // Auto-scrolla till senaste meddelandet när listan uppdateras
  useEffect(() => {
    if (messagesEndRef.current) {
      messagesEndRef.current.scrollIntoView({ behavior: "smooth" });
    }
  }, [messages]);

  // Skicka meddelande (på knapp/enter)
  const sendMessage = async () => {
    if (!connection || !message || !user) return;          // Skicka inte om något saknas

    try {
      // 1) Skapa nyckel och slumpa  (12 byte för AES-GCM)
      const key = await getKey();
      const iv = crypto.getRandomValues(new Uint8Array(12));

      // 2) Kryptera själva meddelandet (text - bytes - krypterat)
      const plaintext = new TextEncoder().encode(message);
      const cipherWithTag = await crypto.subtle.encrypt(
        { name: "AES-GCM", iv },
        key,
        plaintext
      );
      // 3) Gör om IV och cipher till Base64 så att det kan skickas som text
      const ivB64 = toBase64(iv);
      const cipherB64 = toBase64(new Uint8Array(cipherWithTag));

      // 4) Anropa serverns krypterade metod (servern dekrypterar och broadcastar)
      await connection.invoke("SendEncrypted", user, ivB64, cipherB64);

      setMessage("");                                      // Töm inputfältet efter skick
    } catch (err) {
      console.error("Send error:", err);                   // Felsökning i konsolen om det går snett
    }
  };

  return (
    <div style={{ maxWidth: 720, margin: "2rem auto", padding: "1rem" }}>
      <h2>SignalR Chat</h2>

      {/* Chattlista */}
      <div
        style={{
          height: 400,
          overflowY: "auto",
          border: "1px solid #ddd",
          borderRadius: 8,
          padding: "0.75rem",
          background: "#f8fafc",
        }}
      >
        {/* Tom-state när inga meddelanden finns */}
        {messages.length === 0 && (
          <small style={{ color: "#6b7280" }}>Inga meddelanden ännu</small>
        )}

        {/* Rendera varje meddelande (namn + tid + text) */}
        {messages.map((m, i) => (
          <div key={i} style={{ marginBottom: 10 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
              <span style={{ fontWeight: 600 }}>{m.user}</span>
              <span style={{ color: "#6b7280", fontSize: 12 }}>{m.time}</span>
            </div>
            <div
              style={{
                display: "inline-block",
                background: "#3b82f6",
                color: "white",
                padding: "6px 10px",
                borderRadius: 12,
                marginTop: 2,
              }}
            >
              {m.text}
            </div>
          </div>
        ))}

        
        <div ref={messagesEndRef} />
      </div>

      
      <div style={{ display: "flex", gap: 8, marginTop: 12 }}>
        <input
          type="text"
          placeholder="Name"
          value={user}
          onChange={(e) => setUser(e.target.value)}        // Uppdatera användarnamnet
          style={{ padding: 8, borderRadius: 8, border: "1px solid #ccc", width: 180 }}
        />
        <input
          type="text"
          placeholder="Message"
          value={message}
          onChange={(e) => setMessage(e.target.value)}     // Uppdatera meddelandet
          onKeyDown={(e) => e.key === "Enter" && sendMessage()} // Skicka på Enter
          style={{ padding: 8, borderRadius: 8, border: "1px solid #ccc", flex: 1 }}
        />
        <button
          onClick={sendMessage}
          disabled={!user || !message}                      
          style={{
            padding: "8px 16px",
            borderRadius: 8,
            border: "1px solid #2563eb",
            background: !user || !message ? "#93c5fd" : "#3b82f6",
            color: "white",
            cursor: !user || !message ? "not-allowed" : "pointer",
          }}
        >
          Send
        </button>
      </div>
    </div>
  );
}
