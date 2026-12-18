# Stillframe pairing preview

The built-in art stays free. The phone upload is an engineering preview, not a checkout or license gate. No payments are collected.

1. Open /stillframe/ on the display device in a secure WebRTC-capable browser.
2. Choose Upload from phone and scan its five-minute, one-use QR on a phone on the same Wi-Fi.
3. Pick a file and tap Send to screen. The phone normalizes the image to JPEG at up to 1920 pixels on its longest edge, then the devices send it directly over an encrypted WebRTC data channel. The display stores only its last uploaded artwork in its own IndexedDB if supported. Remove saved art deletes that local copy. Unpaired artwork stays on the device.
4. The site relays only connection metadata, not image bytes. Pairing entries expire in five minutes and are deleted on connection close or scheduled cleanup. Device isolation on guest Wi-Fi can block peer-to-peer connections.
5. Test on Vizio hardware after partner access. This web preview does not install an app on Vizio Home or replace the idle screen. A production purchase path and enforceable entitlement are not part of this preview.
