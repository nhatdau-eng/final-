// models.js

export class Room {
    #isBooked = false; 
    #basePrice;

    constructor(id, type, floor, basePrice) {
        this.id = id;       
        this.type = type;     
        this.floor = floor;   
        this.basePrice = basePrice; 
    }

    getIsBooked() { return this.#isBooked; }
    get basePrice() { return this.#basePrice; }
    set basePrice(newPrice) { this.#basePrice = newPrice < 0 ? 0 : newPrice; }
    
    book() { if (this.#isBooked) return false; this.#isBooked = true; return true; }
    cancel() { if (!this.#isBooked) return false; this.#isBooked = false; return true; }

    // ADM-04: Ép trạng thái booking cũ từ localStorage vào instance mới đúc
    setBookedStatusFromStorage(status) {
        this.#isBooked = status;
    }
}

export class Customer {
    constructor(id, name, phone, referredBy = null) {
        this.id = id;                 
        this.name = name;             
        this.phone = phone;           
        this.referredBy = referredBy; 
    }
}

export class BookingSystem {
    constructor() {
        this.roomMap = []; 
        this.bookingHistory = []; 
        this.customers = []; 
        this.bookingCounter = 0;   
    }

    createNewBooking(name, phone, roomId, custId, finalPrice, checkInDate, checkOutDate, nights) {
        const room = this.findRoom(roomId);
        
        // 1. Kiểm tra phòng tồn tại và còn trống không
        if (!room) {
            return { success: false, msg: "⚠️ Phòng không tồn tại!" };
        }
        if (room.getIsBooked()) {
            return { success: false, msg: "⚠️ Phòng này đã có người đặt rồi!" };
        }

        // 2. Kiểm tra/Tạo thông tin khách hàng
        let customer = this.customers.find(c => c.phone === phone || (custId && c.id === custId));
        if (!customer) {
            const newCustId = custId || "KH" + String(this.customers.length + 1).padStart(3, '0');
            customer = new Customer(newCustId, name, phone, null);
            this.customers.push(customer);
        }

        // 3. Tiến hành khóa phòng
        room.book();

        // 4. Tạo hóa đơn booking mới
        this.bookingCounter++;
        
        // Định dạng lại chuỗi ngày lưu trú hiển thị trên bảng lịch sử
        let formattedBookingPeriod = "Chưa xác định";
        if (checkInDate && checkOutDate) {
            const dIn = new Date(checkInDate);
            const dOut = new Date(checkOutDate);
            const strIn = `${dIn.getDate().toString().padStart(2, '0')}/${(dIn.getMonth() + 1).toString().padStart(2, '0')}/${dIn.getFullYear()}`;
            const strOut = `${dOut.getDate().toString().padStart(2, '0')}/${(dOut.getMonth() + 1).toString().padStart(2, '0')}/${dOut.getFullYear()}`;
            formattedBookingPeriod = `${strIn} đến ${strOut} (${nights} đêm)`;
        }

        const roomSnapshot = {
            id: room.id,
            type: room.type,
            floor: room.floor,
            basePrice: room.basePrice
        };

        const newBooking = {
            bookingId: "BK" + String(this.bookingCounter).padStart(3, '0'), 
            customerName: customer.name,
            customerPhone: customer.phone,
            customerId: customer.id, 
            room: roomSnapshot,      
            bookingTime: formattedBookingPeriod, 
            finalPrice: Number(finalPrice),       
            status: "Thành công"
        };

        this.bookingHistory.push(newBooking);


        return { 
            success: true, 
            msg: `🎉 Đặt thành công phòng ${room.id}! Mã hóa đơn: ${newBooking.bookingId}` 
        };
    }

    /**
     * Hàm gợi ý cụm phòng liền kề nhau phục vụ cho nút "Tìm kiếm cụm phòng" ở app.js
     */
    suggestAdjacentRooms(quantity) {
        const allValidClusters = [];

        // Duyệt qua từng tầng một từ thấp lên cao
        for (let floorIndex = 0; floorIndex < this.roomMap.length; floorIndex++) {
            const floorRooms = this.roomMap[floorIndex];
            let currentCluster = [];
             
            // Quét cuốn chiếu từng phòng trong tầng hiện tại từ trái qua phải
            for (let room of floorRooms) {
                if (!room.getIsBooked()) {
                    currentCluster.push(room);
                    
                    if (currentCluster.length === quantity) {
                        allValidClusters.push({
                            floorNum: floorIndex + 1,
                            rooms: [...currentCluster]
                        });
                        currentCluster.shift();
                    }
                } else {
                    currentCluster = [];
                }
            }
        
        }

        if (allValidClusters.length === 0) {
            return { success: false, msg: `❌ Không tìm thấy cụm ${quantity} phòng trống liên tiếp nào trên toàn hệ thống!` };
        }

        const randomIndex = Math.floor(Math.random() * allValidClusters.length);
        const selectedCluster = allValidClusters[randomIndex];

        return {
            success: true,
            floorNum: selectedCluster.floorNum,
            rooms: selectedCluster.rooms
        };
    }
    
   initializeMockData() {
    this.roomMap = [];
        const roomsConfig = [5, 5, 5]; 

    for (let f = 1; f <= 3; f++) {
        const floorRooms = [];
        // Lấy số lượng phòng tương ứng với tầng (f - 1 vì mảng bắt đầu từ index 0)
        const totalRooms = roomsConfig[f - 1]; 

        for (let r = 1; r <= totalRooms; r++) {
            const roomId = `P${f * 100 + r}`;
            
            let type = "VIP", price = 6000000;
            if (r === 1) { type = "Standard"; price = 900000; }
            else if (r === 3|| r === 5) { type = "President"; price = 25000000; }

            floorRooms.push(new Room(roomId, type, f, price));  
        }
        floorRooms.sort((a, b) => a.price - b.price);
        this.roomMap.push(floorRooms);
    }


        this.customers.push(new Customer("KH001", "Ông Lớn A", "0911", null));
        this.customers.push(new Customer("KH002", "Quản Lý B", "0922", "KH001"));
        this.customers.push(new Customer("KH003", "Khách VIP C", "0933", "KH002"));
        this.customers.push(new Customer("KH004", "Khách Lẻ D", "0944", null));
        
        console.log("🏨 Models: Khởi tạo khung dữ liệu gốc thành công!");
    }

    findRoom(roomId) {
        for (let floor of this.roomMap) {
            for (let room of floor) {
                if (room.id === roomId) return room;
            }
        }
        return null;
    }
}