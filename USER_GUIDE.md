# mibandMap: Install and user guide

mibandMap runs on your iPhone, plans the route and sends each instruction as a notification. Mi Fitness forwards it to the Xiaomi Smart Band 10. Nothing is installed on the band.

> **Note:** the app passed automated tests but has **not yet run on a real iPhone and Band 10**. Do section 3 (simulation) before relying on it.

You need: an iPhone with the band paired in Mi Fitness, a cable, a free Apple ID, and a Mac with Xcode 26.4+ (Xcode 27 if the iPhone runs iOS 27), Node.js 22.13+ and CocoaPods.

## 1. Prepare on the Mac
Unzip into a folder with no spaces in its path, then run `bash cai_dat_mac.sh` in Terminal. It installs, tests, generates the project and opens Xcode.

## 2. Install from Xcode
1. **Settings > Accounts**: add your Apple ID.
2. Target **mibandMap > Signing & Capabilities**: automatic signing, your **Personal Team**, and a bundle identifier of your own.
3. **Product > Scheme > Edit Scheme > Run**: Build Configuration **Release**.
4. Connect the iPhone, select it and press **▶**. If asked, turn on Developer Mode and trust your Apple ID under VPN & Device Management.

A free signature lasts **7 days**; press ▶ again to renew it. No Mac? `.github/workflows/build-ios.yml` can build an unsigned .ipa on GitHub to sideload.

## 3. Set up the band
1. Allow Location ("Always", Precise on) and Notifications.
2. **⚙ > Send a test notification**.
3. iPhone **Settings > Bluetooth > ⓘ next to the band > Share System Notifications**.
4. **Mi Fitness > Device > Notifications and calls > App notifications**: turn it on and enable **mibandMap**. Turn **off** "Receive only when phone is locked".
5. Send the test again; the band should buzz. Boxes instead of arrows: choose `<< ^ >>`. Broken Vietnamese letters: turn on **Remove accents**.
6. Pick a destination and press **Simulate** (keep the app open).

## 4. Daily use
Search an address (or long-press the map, or paste coordinates or a full Google Maps link), choose a vehicle, press **Start**, lock the phone. Do not swipe mibandMap or Mi Fitness away. Alerts come for each new turn and again at 500/200/50 m (motorbike), 500/200/70 (car), 200/80/30 (bicycle), 100/40/15 (walking). The app reroutes if you leave the route and stops on arrival. Change language under ⚙.

## 5. Troubleshooting
- Phone shows it, band does not: repeat section 3, check the Mi Fitness connection, turn Focus off.
- Stops when locked: Location "Always", Low Power Mode off, do not close the app.
- App no longer opens: the 7-day signature expired; connect to the Mac and press ▶ again.

## Safety and privacy
Road signs win over the app. No traffic data. Your position and destination go to the FOSSGIS Valhalla server; searches go to OpenStreetMap Nominatim. Both are free servers meant for light use.
