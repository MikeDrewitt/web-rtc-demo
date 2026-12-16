import { WebSocketServer } from "ws";
import { RTCPeerConnection } from "werift";

const wss = new WebSocketServer({ port: 8080 });

wss.on("connection", (ws) => {
  // Using valid STUN URI syntax (note: stun:host:port, never https://)
  //stun:stun.l.google.com:19302
  const pc = new RTCPeerConnection({
    iceServers: [{ urls: "stun:stun.l.google.com:19302" }],
  });

  // 1. Listen for the DataChannel created by React to send messages back
  pc.ondatachannel = (event) => {
    const channel = event.channel;
    channel.stateChanged.subscribe((state) => {
      if (state === "open") {
        channel.send(JSON.stringify({ status: "Connected to Node WebRTC" }));
      }
    });

    // Save channel reference to push processing results later
    pc.returnChannel = channel;
  };

  // 2. Receive incoming video track (RTP packets)
  pc.ontrack = (event) => {
    const track = event.track;
    console.log(`Receiving ${track.kind} track`);

    track.onReceiveRtp.subscribe((rtpPacket) => {
      // TODO: Pipe rtpPacket.payload to FFmpeg, GStreamer, or your frame decoder

      // Example: Send a message back to React every 100 packets
      if (
        rtpPacket.header.sequenceNumber % 100 === 0 &&
        pc.returnChannel?.readyState === "open"
      ) {
        pc.returnChannel.send(
          JSON.stringify({
            type: "frame_processed",
            seq: rtpPacket.header.sequenceNumber,
            timestamp: Date.now(),
          }),
        );
      }
    });
  };

  // 3. Handle ICE candidates from Node -> React
  pc.onicecandidate = ({ candidate }) => {
    if (candidate) {
      ws.send(JSON.stringify({ type: "candidate", candidate }));
    }
  };

  // 4. Handle Signaling messages from React -> Node
  ws.on("message", async (raw) => {
    const msg = JSON.parse(raw);

    if (msg.type === "offer") {
      await pc.setRemoteDescription(msg.offer);
      const answer = await pc.createAnswer();
      await pc.setLocalDescription(answer);
      ws.send(JSON.stringify({ type: "answer", answer: pc.localDescription }));
    } else if (msg.type === "candidate" && msg.candidate) {
      await pc.addIceCandidate(msg.candidate);
    }
  });

  ws.on("close", () => pc.close());
});

console.log("Signaling server running on ws://localhost:8080");
