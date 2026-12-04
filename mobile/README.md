# EventMaster mobile app

Expo/React Native client for the existing EventMaster API.

1. Run the web API from the repository root with `npm run dev`.
2. Set `EXPO_PUBLIC_API_URL` to the API host reachable from the device. For a physical phone, use the computer's LAN IP, not `localhost`.
3. From this directory run `npm install`, then `npm start`.

The same login endpoint supports normal users and admins. The app switches the dashboard and available actions from the role returned by the API.
