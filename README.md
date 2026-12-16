# Proof of concept

This shows that you can connect a react app over webrtc to a node backend (for image processing), and send data back to the client via the same WebRTC connection. Didn't do any work for this, just pasted in what google spat out.

Run server

```
pnpm install
node server.js
```

Run client

```
cd webrtc-demo-frontend
pnpm install
pnpm run dev
```

Messages in react come back in the `onMessage` callback. Downsides of this is that they don't seem to come back via anything the network tab of the browser can track (which is a bit annoying). Benefit of doing it this way is that the data is coming back down via the same webrtc connection rather than requiring a second tunnel over websockets or something. (Though the websocket connection does seem to remain open here so not sure what's up with that).
