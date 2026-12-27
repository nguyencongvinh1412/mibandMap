# Nghiên cứu, kế hoạch và kiểm thử (27/12/2026)

## 1. Công nghệ

| Việc | Chọn | Lý do |
|---|---|---|
| Đưa chữ lên vòng | Thông báo iPhone → ANCS → Mi Fitness → Band 10 | Không cần cài gì lên vòng |
| App | React Native (Expo SDK 58), TypeScript | Kiểm tra kiểu và kiểm thử được mà không cần Mac |
| Bản đồ | Apple Maps (react-native-maps) | Miễn phí, không cần khoá API |
| Tìm đường | Valhalla (FOSSGIS), dữ liệu OpenStreetMap | Miễn phí, có chế độ xe máy `motor_scooter` |
| Tìm địa chỉ | Nominatim | Miễn phí; tối đa 1 yêu cầu/giây, không được gợi ý khi đang gõ |
| Đóng gói | Xcode trên Mac của bạn | Đơn giản nhất; GitHub Actions là phương án dự phòng |
| Cài đặt | Xcode + Apple ID miễn phí | Không tốn phí, phải ký lại mỗi 7 ngày |

App tương tự đã có: band8nav (mã nguồn mở, làm cho Band 8) và Watch Faces & Maps for Mi Band (App Store, chỉ đường không giới hạn là trả phí). mibandMap được viết riêng, không chép mã của hai app này.

## 2. Kiến thức chuyên môn

- **ANCS:** dịch vụ Bluetooth LE của iOS cho phụ kiện đọc thông báo. App chỉ cần tạo thông báo.
- **Chạy nền:** cần `UIBackgroundModes: location`; iOS đánh thức app mỗi khi có vị trí mới.
- **Haversine:** khoảng cách giữa hai toạ độ.
- **Bám tuyến (map matching đơn giản):** chiếu vị trí lên đoạn gần nhất, ưu tiên quanh tiến độ cũ để không nhảy sang đoạn quay lại.
- **Polyline6:** cách Valhalla nén hình dạng tuyến đường.
- **GPS nhiễu:** bỏ điểm sai số trên 80 m; lệch 3 lần liên tiếp mới tìm đường lại; cách nhau ít nhất 15 giây.

## 3. Kế hoạch và trạng thái

1. Lõi dẫn đường (`src/core`): xong.
2. Định vị nền, thông báo, mạng (`src/services`): xong.
3. Giao diện song ngữ (`src/ui`): xong.
4. Kiểm thử tự động và sửa lỗi: xong.
5. Build bằng Xcode trên Mac: **chờ bạn chạy**.
6. Thử trên iPhone 13 + Band 10 thật: **chờ bạn thử**.

## 4. Kiểm thử

77 bài kiểm thử đạt (`npm test`), kiểm tra kiểu không lỗi, đóng gói mã JavaScript cho iOS thành công, tạo được dự án Xcode.

Lỗi đã tìm thấy và sửa:
1. GPS nhiễu quanh ngã rẽ làm vòng rung lặp lại cùng một chỉ dẫn (tối đa 6 lần thay vì 4).
2. Thông báo "tìm đường mới thất bại" biến mất ngay ở lần định vị kế tiếp.
3. Xoá trống ô máy chủ thì ô vẫn trống, không hiện lại địa chỉ mặc định.

Phát hiện khi soát mã và đã sửa: chuyến bị bỏ dở nhiều giờ có thể tự chạy lại.

**Chưa kiểm thử được:** biên dịch bằng Xcode, máy chủ Valhalla/Nominatim thật (các bài kiểm thử dùng dữ liệu giả), GPS thật, chạy nền trên iOS, hiển thị trên Band 10.

## 5. Việc nên làm sau khi thử thật

Chỉnh khoảng cách nhắc theo cảm nhận; lưu địa điểm hay đi; đọc link Google Maps rút gọn.
