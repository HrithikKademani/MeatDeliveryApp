# Play Store Deployment & Release Documentation

This document serves as a complete checklist and guide for preparing, building, and uploading your app ("NBC Premium Beef") to the Google Play Store. It also covers the Razorpay activation issue.

---

## 1. Razorpay Activation Issue (App Link Required)

Razorpay requires a link to verify your business before activating your live account. Since your app is not yet live on the Play Store, you have two options:

> [!TIP]
> **The Standard Solution (Highly Recommended):** 
> You do not need to wait for the Play Store. Instead, create a simple, free 1-page website (using a service like Carrd.co, Google Sites, or Wix).
> **Your website MUST include:**
> 1. Business Name & Contact Information (Email & Phone).
> 2. A brief description of what you sell (Premium Beef).
> 3. **Privacy Policy** page.
> 4. **Terms and Conditions** page.
> 5. **Refund & Cancellation Policy** (Razorpay strictly requires this).
> 
> **Submit this website link to Razorpay.** This is standard industry practice for app-only businesses during the development phase.

---

## 2. Codebase Changes Required BEFORE Building

Currently, your app has some default placeholder settings in `app.json` that **will be rejected** by Google if not changed.

### Update `app.json`
You need to change the `package` name from the default Expo name to your own unique identifier.

```diff
    "android": {
-     "package": "com.anonymous.MelhanUniversal",
+     "package": "com.nadeembeefcentre.app",
      "googleServicesFile": "./google-services.json",
      "newArchEnabled": true,
+     "versionCode": 1,
      "adaptiveIcon": {
        "foregroundImage": "./logo.jpeg",
        "backgroundColor": "#7c0a02"
      }
    }
```
*Note: `versionCode` must be an integer. Every time you upload a new update to the Play Store in the future, you must increase this number (2, 3, 4, etc.).*

---

## 3. Play Store Listing Assets Required

Before you start the upload process in the Google Play Console, gather all these assets in a folder on your computer:

### Text Assets:
* **App Name:** NBC Premium Beef (Max 30 characters)
* **Short Description:** Quick summary of your app (Max 80 characters). *E.g., "Order premium quality beef and cuts delivered straight to your door."*
* **Full Description:** Detailed explanation of the app, features, and business. (Max 4000 characters).

### Image Assets:
* **App Icon:** 512 x 512 pixels (PNG or JPEG).
* **Feature Graphic:** 1024 x 500 pixels (This is the banner shown at the top of your Play Store page).
* **Phone Screenshots:** At least 2-3 screenshots of your app (cart, products, home screen).
* **Tablet Screenshots:** Google requires at least one 7-inch and one 10-inch tablet screenshot (you can resize your phone screenshots if you don't have a tablet UI).

### Legal Links:
* **Privacy Policy URL:** Google strictly requires a live URL to your privacy policy. You can host this on the same free website you create for Razorpay.

---

## 4. Google Play Console: Data Safety & Permissions

During the Play Store submission, Google will ask you a massive questionnaire about what data your app collects. Based on my analysis of your codebase, here is exactly how you should answer:

### Does your app collect or share user data?
**Yes.**

### What data do you collect?
1. **Location:** Approximate & Precise Location (Used via `expo-location` for delivery addresses).
2. **Personal Info:** Name, Email Address, Phone Number, Address (For user accounts and delivery).
3. **Financial Info:** Purchase History (App tracks orders). *Note: Do NOT say you collect credit card info, Razorpay handles that securely off-device.*
4. **Photos/Camera:** Photos (Used via `expo-image-picker` for profile/product uploads).
5. **Device or other IDs:** Device ID (Used via `expo-notifications` to send Push Notifications).

### Why do you collect this data?
For all the above, mark: **"App Functionality"** and **"Account Management"**.

### Is data collection required or optional?
* Location: Required (for delivery).
* Photos: Optional.
* Phone/Name: Required.

---

## 5. Building the App for Play Store (AAB File)

Google Play no longer accepts `.apk` files for new apps. You must provide an **Android App Bundle (.aab)**.
Since you are using Expo, you will use EAS (Expo Application Services) to build the file.

### Build Steps:
1. Open your terminal in the project folder.
2. Run the build command:
   ```bash
   eas build -p android --profile production
   ```
3. EAS will ask you if you want to generate a new Android Keystore. **Say YES.**
   > [!WARNING]
   > EAS will store this keystore in the cloud for you. If you ever leave Expo, you must download this keystore. If you lose the keystore, you can **never update your app on the Play Store again.**
4. Once the build finishes (takes about 10-15 minutes), EAS will give you a link to download the `.aab` file.

---

## 6. Final Upload Steps (Play Console)

1. Go to the [Google Play Console](https://play.google.com/console/) and pay the $25 one-time developer fee if you haven't.
2. Click **Create App**.
3. Fill in the App Name, Default Language, and mark it as a "Free" app.
4. On the dashboard, find the **"Set up your app"** section. Complete *every single task* in that list (App Access, Content Rating, Target Audience, News App, Data Safety).
   * **Target Audience:** Select 18+ (Selecting under 18 requires strict family policy compliance).
5. Go to **Production** on the left menu.
6. Click **Create new release**.
7. Upload the `.aab` file you downloaded from Expo.
8. Add your release notes.
9. Click **Save** -> **Review** -> **Start rollout to Production**.

> [!NOTE]
> For brand new developer accounts, Google's review process can take anywhere from **3 to 7 days**. Be patient!
