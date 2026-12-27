# mibandMap: Hướng dẫn cài đặt và sử dụng

mibandMap chạy trên iPhone, tự tìm đường và gửi mỗi chỉ dẫn thành một thông báo. Mi Fitness chuyển thông báo đó lên Xiaomi Smart Band 10. Không cài gì lên vòng.

> **Lưu ý:** app đã được kiểm thử tự động trên máy chủ, **chưa chạy trên iPhone và Band 10 thật**. Lần đầu hãy làm phần 4 (chạy thử) trước khi ra đường.

## 1. Bạn cần

- iPhone 13 đã ghép Band 10 với app **Mi Fitness**, và cáp nối iPhone với Mac.
- Mac có **Xcode 26.4 trở lên**. Phiên bản Xcode phải hỗ trợ iOS trên iPhone: nếu iPhone chạy iOS 27 thì cần **Xcode 27** (Mac chip Apple, macOS Tahoe 26.6 trở lên).
- **Node.js 22.13 trở lên** (bản LTS từ nodejs.org) và **CocoaPods** (`brew install cocoapods`, cần có Homebrew từ brew.sh).
- Một Apple ID (miễn phí). Không cần GitHub hay Sideloadly.

## 2. Cài app từ Mac lên iPhone

1. Giải nén `mibandMap.zip` vào thư mục **không có khoảng trắng** trong đường dẫn, ví dụ `~/mibandMap`.
2. Mở **Terminal**, gõ `cd ~/mibandMap` rồi `bash cai_dat_mac.sh`. Lần đầu mất vài phút trở lên. Xong thì Xcode tự mở.
3. Xcode > **Settings > Accounts** > thêm Apple ID.
4. Cột trái chọn **mibandMap** (biểu tượng xanh) > TARGETS **mibandMap** > **Signing & Capabilities**: bật **Automatically manage signing**, Team chọn **Personal Team** của bạn. Đổi **Bundle Identifier** thành tên riêng, ví dụ `com.tenban.mibandmap`.
5. Menu **Product > Scheme > Edit Scheme > Run > Build Configuration**: chọn **Release**. Bước này quan trọng: bản Debug chỉ chạy khi Mac đang bật máy chủ phát triển.
6. Cắm iPhone, bấm **Tin cậy**, chọn iPhone ở thanh trên cùng rồi bấm **▶**.
7. Nếu được yêu cầu: trên iPhone bật **Cài đặt > Quyền riêng tư & Bảo mật > Chế độ nhà phát triển**, và **Cài đặt > Cài đặt chung > VPN & Quản lý thiết bị** > tin cậy Apple ID của bạn. Bấm **▶** lại.

Khi app đã mở trên iPhone, có thể rút cáp.

### Giới hạn 7 ngày
Với Apple ID miễn phí, app hết hạn sau **7 ngày**. Cắm iPhone vào Mac, mở `ios/mibandMap.xcworkspace` và bấm **▶** lại (không cần chạy lại script). Nếu chạy lại script thì phải làm lại bước 4 và 5.

### Nếu Xcode báo lỗi
Mở **Report navigator** (⌘9), chọn lần build bị lỗi, chụp hoặc chép **dòng lỗi đỏ đầu tiên** và gửi cho mình.

## 4. Cho Band 10 nhận chỉ đường (làm một lần)

1. Mở mibandMap, cho phép **Vị trí** ("Khi dùng ứng dụng", sau đó chọn **Luôn luôn**) và **Thông báo**. Giữ bật **Vị trí chính xác**.
2. Bấm **⚙ > Gửi thông báo thử**. iPhone phải hiện thông báo "⬅ 200 m".
3. **Cài đặt iPhone > Bluetooth** > bấm ⓘ cạnh Band 10 > bật **Chia sẻ thông báo hệ thống**.
4. Mở **Mi Fitness > Thiết bị > Thông báo & cuộc gọi > Thông báo ứng dụng**: bật lên, rồi bật **mibandMap** (nếu không thấy tên, tìm mục ứng dụng khác/tuỳ chỉnh).
5. Ở cùng khu vực đó, **tắt** tuỳ chọn "Chỉ nhận khi điện thoại bị khoá".
6. Gửi thông báo thử lần nữa. Vòng phải rung và hiện chữ.

Kiểm tra cách hiển thị:
- Mũi tên hiện thành ô vuông: ⚙ > Kiểu mũi tên > chọn `<< ^ >>`.
- Chữ tiếng Việt bị lỗi: ⚙ > bật **Bỏ dấu tiếng Việt**.

Sau đó chọn một điểm đến và bấm **Chạy thử**: app giả lập di chuyển dọc tuyến, vòng sẽ rung như đi thật. Giữ app mở khi chạy thử.

## 5. Sử dụng hằng ngày

1. Gõ địa chỉ rồi bấm **Tìm**, hoặc **nhấn giữ trên bản đồ**. Cũng có thể dán toạ độ (`10.7725, 106.6980`) hoặc link Google Maps dạng đầy đủ (link rút gọn `maps.app.goo.gl` chưa đọc được).
2. Chọn **Xe máy / Ô tô / Xe đạp / Đi bộ**.
3. Bấm **Bắt đầu**, khoá màn hình và cất điện thoại. **Đừng vuốt tắt** mibandMap hay Mi Fitness.
4. Vòng rung khi có ngã rẽ mới và khi còn khoảng:

| Phương tiện | Nhắc ở |
|---|---|
| Xe máy | 500, 200, 50 m |
| Ô tô | 500, 200, 70 m |
| Xe đạp | 200, 80, 30 m |
| Đi bộ | 100, 40, 15 m |

5. Đi lệch đường, app tự tìm đường mới (cần có mạng). Đến nơi thì app tự dừng. Muốn dừng sớm, bấm **Dừng**.

Đổi ngôn ngữ: ⚙ > Ngôn ngữ > Tiếng Việt / English.

## 6. Xử lý sự cố

| Hiện tượng | Cách làm |
|---|---|
| iPhone có thông báo, vòng không rung | Làm lại phần 4; mở Mi Fitness xem vòng còn kết nối; tắt chế độ Tập trung / Không làm phiền |
| Khoá màn hình thì ngừng chỉ đường | Vị trí: **Luôn luôn**; tắt Chế độ nguồn điện thấp; không vuốt tắt app |
| Không tìm ra địa chỉ có số nhà | Dữ liệu bản đồ mở còn thiếu số nhà: tìm theo tên đường hoặc nhấn giữ trên bản đồ |
| "Máy chủ miễn phí đang bận" | Đợi vài giây, thử lại |
| App không mở được sau một tuần | Hết hạn ký: cắm vào Mac, bấm ▶ trong Xcode |

## 7. An toàn, riêng tư, giới hạn

- Chỉ liếc vòng khi an toàn. **Luôn theo biển báo** nếu khác với chỉ dẫn (đường một chiều, đường cấm xe máy, công trình).
- Không có thông tin kẹt xe. Thời gian dự kiến chỉ là ước lượng.
- Bản đồ trên vòng không có; chỉ có mũi tên, khoảng cách và tên đường.
- Tìm đường gửi vị trí và điểm đến tới máy chủ Valhalla của FOSSGIS; tìm địa chỉ gửi nội dung tìm và khu vực gần bạn tới Nominatim (OpenStreetMap). Đây là máy chủ miễn phí cho mức dùng nhỏ, không nên phát hành app cho nhiều người dùng.

## 8. Cách khác: không cần cài Xcode

GitHub build file `.ipa` giúp bạn, rồi Sideloadly trên Mac cài vào iPhone. Cách này thay cho mục 2.

1. Đăng ký tại github.com, cài **GitHub Desktop** và đăng nhập.
2. Giải nén `mibandMap.zip`. Trong GitHub Desktop: **File > Add local repository** > chọn thư mục `mibandMap` > **create a repository**.
3. Bấm **Publish repository**. Bỏ chọn "Keep this code private" thì build miễn phí không giới hạn, nhưng mã nguồn sẽ công khai.
4. Trên web: tab **Actions > Build mibandMap IPA** (bấm **Run workflow** nếu chưa tự chạy). Khi có dấu tích xanh, tải **mibandMap-ipa** ở mục Artifacts và giải nén. Nếu đỏ, gửi mình file **build-log**.
5. Cài **Sideloadly** từ https://sideloadly.io, cắm iPhone, kéo `mibandMap.ipa` vào, nhập Apple ID, bấm **Start**.
6. Trên iPhone: bật **Chế độ nhà phát triển** (trong Quyền riêng tư & Bảo mật) và tin cậy Apple ID (Cài đặt chung > VPN & Quản lý thiết bị).

App vẫn hết hạn sau 7 ngày: bật tự làm mới trong Sideloadly, hoặc cài lại cùng file với cùng Apple ID. Sau đó làm tiếp mục 4.
