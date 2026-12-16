import React, { useEffect, useRef, useState } from "react";

export default function VideoStreamer() {
  const videoRef = useRef(null);
  const pcRef = useRef(null);
  const wsRef = useRef(null);
  const [messages, setMessages] = useState([]);

  useEffect(() => {
    let localStream;

    async function startWebRTC() {
      // 1. Capture webcam
      localStream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
      if (videoRef.current) videoRef.current.srcObject = localStream;

      // 2. Initialize PeerConnection with valid STUN syntax
      const pc = new RTCPeerConnection({
        iceServers: [{ urls: "stun:stun.l.google.com:19302" }],
      });
      pcRef.current = pc;

      // 3. Create DataChannel BEFORE creating the offer
      const channel = pc.createDataChannel("server-messages");
      channel.onmessage = (event) => {
        setMessages((prev) => [...prev.slice(-9), event.data]);
      };

      // 4. Add local video track to the connection
      localStream.getTracks().forEach((track) => pc.addTrack(track, localStream));

      // 5. Connect WebSocket for signaling
      const ws = new WebSocket("ws://localhost:8080");
      wsRef.current = ws;

      pc.onicecandidate = (event) => {
        if (event.candidate && ws.readyState === WebSocket.OPEN) {
          ws.send(JSON.stringify({ type: "candidate", candidate: event.candidate }));
        }
      };

      ws.onopen = async () => {
        const offer = await pc.createOffer();
        await pc.setLocalDescription(offer);
        ws.send(JSON.stringify({ type: "offer", offer }));
      };

      ws.onmessage = async (event) => {
        const msg = JSON.parse(event.data);
        if (msg.type === "answer") {
          await pc.setRemoteDescription(msg.answer);
        } else if (msg.type === "candidate") {
          await pc.addIceCandidate(msg.candidate);
        }
      };
    }

    startWebRTC().catch(console.error);

    return () => {
      localStream?.getTracks().forEach((t) => t.stop());
      pcRef.current?.close();
      wsRef.current?.close();
    };
  }, []);

  return (
    <div>
      <video ref={videoRef} autoPlay playsInline muted style={{ width: 400 }} />
      <h3>Messages from Node Server:</h3>
      <ul>
        {messages.map((m, i) => (
          <li key={i}>{m}</li>
        ))}
      </ul>
    </div>
  );
}