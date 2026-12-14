# Welcome to your Expo app 👋

This is an [Expo](https://expo.dev) project created with [`create-expo-app`](https://www.npmjs.com/package/create-expo-app).

## Get started

1. Install dependencies

   ```bash
   npm install
   ```

2. Start the app

   ```bash
   npx expo start
   ```

In the output, you'll find options to open the app in a

- [development build](https://docs.expo.dev/develop/development-builds/introduction/)
- [Android emulator](https://docs.expo.dev/workflow/android-studio-emulator/)
- [iOS simulator](https://docs.expo.dev/workflow/ios-simulator/)
- [Expo Go](https://expo.dev/go), a limited sandbox for trying out app development with Expo

You can start developing by editing the files inside the **app** directory. This project uses [file-based routing](https://docs.expo.dev/router/introduction).

## Get a fresh project

When you're ready, run:

```bash
npm run reset-project
```

This command will move the starter code to the **app-example** directory and create a blank **app** directory where you can start developing.

### Other setup steps

- To set up ESLint for linting, run `npx expo lint`, or follow our guide on ["Using ESLint and Prettier"](https://docs.expo.dev/guides/using-eslint/)
- If you'd like to set up unit testing, follow our guide on ["Unit Testing with Jest"](https://docs.expo.dev/develop/unit-testing/)
- Learn more about the TypeScript setup in this template in our guide on ["Using TypeScript"](https://docs.expo.dev/guides/typescript/)

## Learn more

To learn more about developing your project with Expo, look at the following resources:

- [Expo documentation](https://docs.expo.dev/): Learn fundamentals, or go into advanced topics with our [guides](https://docs.expo.dev/guides).
- [Learn Expo tutorial](https://docs.expo.dev/tutorial/introduction/): Follow a step-by-step tutorial where you'll create a project that runs on Android, iOS, and the web.

## Join the community

Join our community of developers creating universal apps.

- [Expo on GitHub](https://github.com/expo/expo): View our open source platform and contribute.
- [Discord community](https://chat.expo.dev): Chat with Expo users and ask questions.
# kool-logistics_mobile
# kool-logistics_mobile
# kool-logistics_mobile
# kool-logistics_mobile
# kool-logistics_mobile

## Web app (installable, deployed on Vercel)

The same code runs as a web app that installs to the phone's home screen (PWA).

- `src/app/+html.tsx`: the page head. Links the manifest, adds iOS home-screen tags, registers the service worker and adds mobile-app CSS.
- `public/manifest.json`, `public/icons/`, `public/sw.js`: install info, icons and offline caching.
- `vercel.json`: the build command (`npx expo export --platform web`), the `dist` output and the `/order/:id` rewrite.

Build and try it locally:

```sh
npx expo export --platform web
npx serve dist
```

Deploy: import the `kool-logistics` GitHub repo into Vercel and keep the default Root Directory (the repo root). vercel.json supplies the build settings, and every push to `main` redeploys. Under Settings → Environment Variables, set:

- `EXPO_PUBLIC_API_BASE_URL` = `https://kool-backend-node-frankfurt.onrender.com`
- `EXPO_PUBLIC_CRM_API_BASE_URL` = the CRM API URL (used by the delivery rating screen)

These are baked in at build time, so redeploy after changing them. The backend must accept the Vercel domain in CORS (`CORS_ALLOWED_ORIGINS`, or `CORS_ALLOW_ALL_ORIGINS=true`).

To install: open the URL on the phone. On Android Chrome, use the menu → **Install app**. On iPhone Safari, use Share → **Add to Home Screen**.
