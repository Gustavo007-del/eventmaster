# EventMaster mobile app

Expo/React Native client for the existing EventMaster API.

1. Run the web API from the repository root with `npm run dev`.
2. Set `EXPO_PUBLIC_API_URL` to the API host reachable from the device. For a physical phone, use the computer's LAN IP, not `localhost`.
3. From this directory run `npm install`, then `npm start`.

For push notifications, configure an Expo project ID as `EXPO_PUBLIC_EAS_PROJECT_ID` when building. The app registers the device token with `/api/user/devices` after login.

## Build an APK

Install and sign in to EAS, then run:

```bash
npx eas login
npx eas build:configure
eas env:create --name EXPO_PUBLIC_API_URL --value https://your-api.example.com --environment preview
eas env:create --name EXPO_PUBLIC_EAS_PROJECT_ID --value your-expo-project-id --environment preview
npx eas build --platform android --profile preview
```

The `preview` profile in `eas.json` produces an installable APK. Use `production` for a Play Store `.aab`. Never put backend secrets or payment secret keys in Expo variables.

The same login endpoint supports normal users and admins. The app switches the dashboard and available actions from the role returned by the API.

## Implemented mobile features

- Bottom-tab navigation for Home, Inventory, and Scanner.
- Date-range rental inventory with live conflict-safe availability.
- Cart checkout and WhatsApp request deep links.
- QR and barcode scanning using Expo Camera. Numeric codes resolve to equipment IDs.
- Optional return-condition photo capture/upload.
- Digital rental-agreement signatures stored against the rental.
- Delivery GPS updates with status and last-location history.
- Razorpay payment order and signature verification flow.
- Admin rental approval, return, and WhatsApp actions.

## Native payment build

Razorpay is a native module, so payment testing requires a development build or APK, not Expo Go. Configure the web server with `RAZORPAY_KEY_ID` and `RAZORPAY_KEY_SECRET`, then create a preview APK with EAS. Keep the secret only on the backend.
