SELENE + NEW SCRAMJET BACKEND

This project is packaged as ONE Node web service. Do not deploy it as a Static Site.

RENDER SETUP
1. Put the contents of this folder in a new GitHub repository (keep index.html,
   Selene_files, package.json, server.mjs and scram-sw.js together at the top level).
2. In Render, create a NEW Web Service connected to that repository.
3. Runtime: Node. Build command: npm install. Start command: npm start.
4. No environment variables are required. Render supplies PORT automatically.
5. Deploy, then open https://YOUR-SERVICE.onrender.com/health . It should show
   {"ok":true,"service":"selene-scramjet-backend"}.
6. Open the service root. Test the proxy in a normal browser tab, not an iframe.

IMPORTANT
- This uses Scramjet 2.1.0, controller 0.1.0, utilities 0.1.0 and Wisp 0.5.4.
- The frontend's engine-version override and patched-Epoxy override are disabled
  so its paths match the new backend's installed package files.
- The proxy is experimental. Some sites will still block embedding, logins,
  streaming video, or multiplayer features. A working Wisp connection does not
  guarantee every destination site will work.
- A public Wisp proxy can be abused and can generate hosting/network costs.
  Keep the deployment private while testing; do not publish it widely until
  access controls and usage limits are considered.
- This is a new backend implementation, not Selene's private server or source.
