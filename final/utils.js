// utils.js
import { Room, Customer } from './models.js';

// Hàm format tiền tệ VNĐ tiện ích
export function formatVND(amount) {
    const safeAmount = amount || 0; 
    return safeAmount.toLocaleString('vi-VN') + "đ";
}

// ADM-03: Thuật toán đệ quy tính điểm thưởng Referral
export function calculateReferralPoints(customerId, customersList) {
    const customer = customersList.find(c => c.id === customerId);
    if (!customer || customer.referredBy === null) {
        return 0;
    }
    return 10 + calculateReferralPoints(customer.referredBy, customersList);
}

// ADM-04: HÀM LƯU DỮ LIỆU XUỐNG LOCALSTORAGE
export function saveStateToStorage(bookingSystem) {
    const dataToSave = {
        roomMapRaw: bookingSystem.roomMap.map(floor => floor.map(room => ({
            id: room.id,
            type: room.type,
            floor: room.floor,
            basePrice: room.basePrice,
            isBooked: room.getIsBooked()
        }))),
        bookingHistory: bookingSystem.bookingHistory,
        customers: bookingSystem.customers,
        bookingCounter: bookingSystem.bookingCounter
    };
    localStorage.setItem("luxestay_backup_data", JSON.stringify(dataToSave));
    console.log("💾 Storage: Đã đồng bộ dữ liệu an toàn xuống LocalStorage!");
}

// ADM-04: PHỤC HỒI ĐỐI TƯỢNG KHI TẢI LẠI TRANG
export function loadStateFromStorage(bookingSystem) {
    const savedString = localStorage.getItem("luxestay_backup_data");
    if (!savedString) return false;

    try {
        const rawData = JSON.parse(savedString);
        
        if (!rawData.bookingHistory || rawData.bookingHistory.length === 0) {
            if (!rawData.customers || rawData.customers.length <= 4) {
                return false; 
            }
        }
        
        // Khôi phục mảng phòng 2D và tạo lại instance đối tượng Room chuẩn xác
        bookingSystem.roomMap = rawData.roomMapRaw.map(floorRaw => {
            return floorRaw.map(r => {
                const restoredRoom = new Room(r.id, r.type, r.floor, r.basePrice);
                restoredRoom.setBookedStatusFromStorage(r.isBooked);
                return restoredRoom;
            });
        });

        bookingSystem.bookingHistory = rawData.bookingHistory || [];
        bookingSystem.bookingCounter = rawData.bookingCounter || 0;
        
        bookingSystem.customers = (rawData.customers || []).map(c => 
            new Customer(c.id, c.name, c.phone, c.referredBy)
        );

        console.log("⚡ Storage: Phục hồi trạng thái thành công!");
        return true; 
    } catch (error) {
        console.error("❌ Storage lỗi phục hồi:", error);
        return false;
    }
}