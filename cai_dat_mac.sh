#!/bin/bash
# Chuẩn bị dự án trên Mac rồi mở Xcode. Chạy: bash cai_dat_mac.sh
# Prepares the project on a Mac and opens Xcode.
set -e
cd "$(dirname "$0")"

fail() { echo "LỖI / ERROR: $1" >&2; exit 1; }

[ "$(uname)" = "Darwin" ] || fail "Chỉ chạy trên macOS."
case "$PWD" in *" "*) fail "Đường dẫn thư mục có khoảng trắng, hãy chuyển sang ví dụ ~/mibandMap";; esac
xcodebuild -version >/dev/null 2>&1 || fail "Chưa sẵn sàng Xcode. Cài Xcode từ App Store, mở một lần, rồi chạy: sudo xcode-select -s /Applications/Xcode.app"
command -v node >/dev/null || fail "Chưa có Node.js. Cài bản LTS từ https://nodejs.org"
node -e 'const [a,b]=process.versions.node.split(".").map(Number);process.exit(a>22||(a===22&&b>=13)?0:1)' || fail "Cần Node.js 22.13 trở lên."
command -v pod >/dev/null || fail "Chưa có CocoaPods. Cài: brew install cocoapods"

npm ci
npm test
npx expo prebuild --platform ios --no-install
(cd ios && pod install)
open ios/mibandMap.xcworkspace
echo "Xong. Làm tiếp các bước trong Xcode theo HUONG_DAN.md, mục 2."
