// app.js
import { BookingSystem, Customer } from './models.js';
import { calculateReferralPoints, saveStateToStorage, loadStateFromStorage } from './utils.js';
import * as UI from './ui.js';

const system = new BookingSystem();
let highlightedRoomIds = [];
let currentDiscountRate = 0;
let isSortDescending = true;

function updateEntireUserInterface() {
    if (system.roomMap) {
        // Sao chép ma trận phòng 2 chiều để tránh làm đột biến dữ liệu gốc của hệ thống
        const sortedRoomMap = system.roomMap.map(floorRooms => {
            // Sắp xếp các phòng trong tầng theo giá tiền thực tế (a.basePrice - b.basePrice)
            // (Chặn hoàn toàn bẫy ép kiểu chuỗi mặc định của JavaScript)
            return [...floorRooms].sort((a, b) => a.basePrice - b.basePrice);
        });

        const sortedSystemAdapter = {
           ...system, 
            roomMap: sortedRoomMap
        };

        // Truyền đối tượng đã được sắp xếp cấu trúc sang mô-đun vẽ giao diện
        UI.drawHotelMap(sortedSystemAdapter, highlightedRoomIds, handleRoomSelection);
    } else {
        // Trường hợp phòng thủ phòng ngừa lỗi khuyết dữ liệu hệ thống
        UI.drawHotelMap(system, highlightedRoomIds, handleRoomSelection);
    }

    // Giữ nguyên các hàm vẽ bảng admin và biểu đồ doanh thu bên dưới của bạn
    UI.drawBookingTable(system.bookingHistory);
    UI.drawCustomerTable(system);
    UI.drawRevenueChart(system.bookingHistory);

    const countElement = document.getElementById("available-count");
    if (countElement && system.roomMap) {
        const totalAvailable = system.roomMap.flat().filter(room => !room.getIsBooked()).length;
        countElement.innerText = totalAvailable;
    }
}


function handleRoomSelection(roomId) {
    document.getElementById("form-room-id").value = roomId;
    handleLivePriceCalculation(); 
    document.getElementById("booking-form-section").scrollIntoView({ behavior: 'smooth' });
}

function handleLivePriceCalculation() {
    const roomId = document.getElementById("form-room-id").value;
    const priceDisplay = document.getElementById("live-price-text");
    const room = system.findRoom(roomId);

    if (!room) return;

    const checkInVal = document.getElementById("form-check-in")?.value;
    const checkOutVal = document.getElementById("form-check-out")?.value;
    let nights = 1; 

    if (checkInVal && checkOutVal) {
        const diffTime = new Date(checkOutVal) - new Date(checkInVal);
        const calculatedNights = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
        if (calculatedNights > 0) nights = calculatedNights;
    }

    const totalBasePrice = room.basePrice * nights;
    const finalPrice = totalBasePrice * (1 - currentDiscountRate);
    
    priceDisplay.innerHTML = currentDiscountRate > 0 
        ? `<del style="color:red">${totalBasePrice.toLocaleString()}đ</del> còn <strong>${finalPrice.toLocaleString()}đ</strong> (Giảm 5% - Đang tính ${nights} đêm)`
        : `<strong>${finalPrice.toLocaleString()}đ</strong> (Đang tính ${nights} đêm)`;
}

document.addEventListener("DOMContentLoaded", () => {
    const statusLoadOldData = loadStateFromStorage(system);
    if (!statusLoadOldData) {
        console.log("🏨 Hệ thống: Chưa có dữ liệu cũ hoặc dữ liệu rỗng. Tiến hành nạp dữ liệu mẫu!");
        system.initializeMockData();
    }

    updateEntireUserInterface();

    document.getElementById("form-check-in")?.addEventListener("input", handleLivePriceCalculation);
    document.getElementById("form-check-out")?.addEventListener("input", handleLivePriceCalculation);

    document.getElementById("form-customer-id")?.addEventListener("input", function() {
        const custId = this.value.trim();
        const points = calculateReferralPoints(custId, system.customers);
        const notifyBox = document.getElementById("referral-discount-notify");

        if (points >= 20) {
            currentDiscountRate = 0.05; 
            notifyBox.style.display = "block";
            notifyBox.innerHTML = `🎉 Người giới thiệu đạt ${points} điểm đệ quy. Form kích hoạt giảm giá 5%!`;
        } else {
            currentDiscountRate = 0;
            notifyBox.style.display = "none";
        }
        handleLivePriceCalculation(); 
    });

    document.getElementById("btn-suggest-adjacent")?.addEventListener("click", () => {
        const qty = parseInt(document.getElementById("suggest-quantity").value);
        const msgBox = document.getElementById("suggest-msg");
        highlightedRoomIds = [];
        if(msgBox) msgBox.style.display = "none";

        const res = system.suggestAdjacentRooms(qty);
        if (res.success) {
            highlightedRoomIds = res.rooms.map(r => r.id);
            if(msgBox) {
                msgBox.style.display = "block"; 
                msgBox.style.backgroundColor = "#fff3cd"; 
                msgBox.style.color = "#856404";
                msgBox.innerHTML = `💡 Đã tìm thấy cụm ${qty} phòng liền kề trống ở Tầng ${res.floorNum}!`;
            }
        } else {
            if(msgBox) {
                msgBox.style.display = "block"; 
                msgBox.style.backgroundColor = "#f8d7da"; 
                msgBox.style.color = "#721c24";
                msgBox.innerHTML = res.msg;
            }
        }
        UI.drawHotelMap(system, highlightedRoomIds, handleRoomSelection);
    });

    document.getElementById("hotel-booking-form")?.addEventListener("submit", function(e) {
    e.preventDefault();
    const name = document.getElementById("form-customer-name").value.trim();
    const phone = document.getElementById("form-customer-phone").value.trim();
    const roomId = document.getElementById("form-room-id").value.trim();
    const custId = document.getElementById("form-customer-id").value.trim();
    const errBox = document.getElementById("form-error-msg");

    // Lấy giá trị ngày từ giao diện
    const checkInDate = document.getElementById("form-check-in")?.value;
    const checkOutDate = document.getElementById("form-check-out")?.value;

    // BƯỚC 1: Kiểm tra xem các ô nhập liệu có tồn tại và đã được điền chưa (Chống Crash NaN)
    if (!name || !phone || !roomId || !checkInDate || !checkOutDate) {
        errBox.style.display = "block"; 
        errBox.style.backgroundColor = "#f8d7da"; 
        errBox.style.color = "#721c24";
        errBox.innerHTML = "⚠️ Vui lòng điền đủ họ tên, ngày nhận/trả phòng và click chọn phòng trống!";
        return; // Dừng lại luôn nếu thiếu ngày, không chạy xuống dưới gây lỗi
    }

    // BƯỚC 2: Kiểm tra định dạng số điện thoại
    const phoneRegex = /^0(3|5|7|8|9)[0-9]{8}$/;
    if (!phoneRegex.test(phone)) {
        errBox.style.display = "block"; 
        errBox.style.backgroundColor = "#f8d7da"; 
        errBox.style.color = "#721c24";
        errBox.innerHTML = "⚠️ Số điện thoại không hợp lệ! Vui lòng nhập đúng 10 số theo định dạng Việt Nam.";
        return;
    }

    // BƯỚC 3: Tính toán số đêm an toàn sau khi đã chắc chắn có dữ liệu ngày
    const dIn = new Date(checkInDate);
    const dOut = new Date(checkOutDate);
    const diffTime = dOut - dIn;
    const nights = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

    if (nights <= 0) {
        errBox.style.display = "block"; 
        errBox.style.backgroundColor = "#f8d7da"; 
        errBox.style.color = "#721c24";
        errBox.innerHTML = "⚠️ Ngày trả phòng phải sau ngày nhận phòng ít nhất 1 ngày!";
        return;
    }

    // BƯỚC 4: Tiến hành đặt phòng nếu tất cả đều hợp lệ
    const room = system.findRoom(roomId);
    const finalPrice = room ? (room.basePrice * nights) * (1 - currentDiscountRate) : 0;

    const res = system.createNewBooking(name, phone, roomId, custId, finalPrice, checkInDate, checkOutDate, nights);
    
    if (res.success) {
        errBox.style.display = "block"; 
        errBox.style.backgroundColor = "#d4edda"; 
        errBox.style.color = "#155724";
        errBox.innerHTML = `${res.msg} (Tổng thời gian lưu trú: ${nights} đêm)`;

        highlightedRoomIds = [];
        currentDiscountRate = 0;
        this.reset();
        document.getElementById("referral-discount-notify").style.display = "none";
        document.getElementById("live-price-text").innerText = "Chưa chọn phòng";

        saveStateToStorage(system);
        updateEntireUserInterface();
    } else {
        errBox.style.display = "block"; 
        errBox.style.backgroundColor = "#f8d7da"; 
        errBox.style.color = "#721c24";
        errBox.innerHTML = res.msg;
    }
});
// XỬ LÝ ĐẢO TRẠNG THÁI SẮP XẾP TĂNG / GIẢM DẦN
    document.getElementById("btn-sort-price")?.addEventListener("click", function() {
        // 1. Tạo bản sao mảng lịch sử hóa đơn để tránh làm biến đổi mảng gốc (Tư duy pure function)
        const sortedHistory = [...system.bookingHistory];
         
        // 2. Kiểm tra biến cờ hiệu để quyết định thuật toán so sánh số (Chặn hoàn toàn bẫy ép kiểu chuỗi)
        if (isSortDescending) {
            // Sắp xếp GIẢM DẦN (Giá cao xuống thấp)
            sortedHistory.sort((a, b) => b.finalPrice - a.finalPrice);
            // Đổi nhãn giao diện của nút để người dùng biết bấm tiếp theo sẽ là gì
            this.innerHTML = "🔽 Sắp xếp giá: Cao → Thấp";
        } else {
            // Sắp xếp TĂNG DẦN (Giá thấp lên cao)
            sortedHistory.sort((a, b) => a.finalPrice - b.finalPrice);
            // Đổi nhãn giao diện của nút
            this.innerHTML = "🔼 Sắp xếp giá: Thấp → Cao";
          
       
        }

        // 3. Gọi hàm của UI Module để vẽ lại bảng Admin với mảng vừa sắp xếp xong
        UI.drawBookingTable(sortedHistory);

        // 4. ĐẢO TRẠNG THÁI BIẾN CỜ HỆ THỐNG (true thành false, false thành true)
        isSortDescending = !isSortDescending;
    });
});