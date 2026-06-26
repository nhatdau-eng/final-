// ui.js
import { formatVND, calculateReferralPoints } from './utils.js';

// Render lưới sơ đồ phòng cho khách chọn
export function drawHotelMap(bookingSystem, highlightedRoomIds, onRoomClickCallback) {
    const container = document.getElementById("room-grid-container");
    if (!container) return;
    container.innerHTML = ""; 
    let htmlContent = "";

    bookingSystem.roomMap.forEach((floor) => {
        floor.forEach((room) => {
            let statusClass = room.getIsBooked() ? "bg-red" : "bg-green";
            let statusText = room.getIsBooked() ? "Đã đặt 🔴" : "Còn trống 🟢";

            if (highlightedRoomIds.includes(room.id) && !room.getIsBooked()) {
                statusClass = "bg-highlight";
                statusText = "⭐ Phòng gợi ý cạnh nhau!";
            }

            htmlContent += `
                <div class="room-card ${statusClass} ${!room.getIsBooked() ? 'clickable-room' : ''}" data-id="${room.id}">
                    <h4>${room.id}</h4>
                    <p>Loại: <strong>${room.type}</strong></p>
                    <p>Giá: ${formatVND(room.basePrice)}</p>
                    <p style="font-size: 11px; margin-top: 5px; color: #555;">${statusText}</p>
                </div>
            `;
        });
    });
    container.innerHTML = htmlContent;

    container.querySelectorAll(".clickable-room").forEach(card => {
        card.addEventListener("click", () => {
            const selectedRoomId = card.getAttribute("data-id");
            onRoomClickCallback(selectedRoomId);
        });
    });
}

// Render danh sách bảng lịch sử đặt phòng bên phân hệ Admin
export function drawBookingTable(bookingHistory) {
    const tbody = document.getElementById("admin-table-body");
    if (!tbody) return;
    tbody.innerHTML = "";
    let tableHtml = "";
    
    bookingHistory.forEach(invoice => {
        const displayTime = invoice.bookingTime || "--/--/---- --:--:--";
        // Lấy đúng số tiền khách trả thực tế (finalPrice), phòng hờ lấy giá gốc
        const actualPaid = invoice.finalPrice !== undefined ? invoice.finalPrice : invoice.room.basePrice;

        tableHtml += `
            <tr>
                <td><strong>${invoice.bookingId}</strong></td>
                <td>${invoice.customerName} <small style="color:#7f8c8d">(${invoice.customerId || 'Khách vãng lai'})</small></td>
                <td><span class="badge-room">${invoice.room.id}</span></td>
                <td style="color: #4a5568; font-size: 12px; font-family: monospace;">${displayTime}</td>
                <td><strong>${formatVND(actualPaid)}</strong></td>
                <td style="color: green; font-weight: bold;">${invoice.status}</td>
            </tr>
        `;
    });
    tbody.innerHTML = tableHtml;
}

// Render danh sách khách hàng kèm điểm đệ quy
export function drawCustomerTable(bookingSystem) {
    const tbody = document.getElementById("admin-customer-body");
    if (!tbody) return;
    tbody.innerHTML = "";
    let html = "";
    bookingSystem.customers.forEach(cust => {
        const points = calculateReferralPoints(cust.id, bookingSystem.customers);
        html += `
            <tr>
                <td>${cust.id}</td>
                <td><strong>${cust.name}</strong></td>
                <td>${cust.phone}</td>
                <td><span class="badge-points">${points} điểm</span></td>
            </tr>
        `;
    });
    tbody.innerHTML = html;
}

// Vẽ biểu đồ cột doanh thu chính xác theo số tiền thực tế khách trả
export function drawRevenueChart(bookingHistory) {
    const canvas = document.getElementById("revenueChart");
    if (!canvas) return;
    const ctx = canvas.getContext("2d");

    const revenueData = bookingHistory.reduce((acc, curr) => {
        const roomType = curr.room.type; 
        const pricePaid = curr.finalPrice !== undefined ? curr.finalPrice : curr.room.basePrice;
        if (acc[roomType] !== undefined) {
            acc[roomType] += pricePaid;
        }
        return acc;
    }, { "Standard": 0, "VIP": 0, "President": 0 });

    ctx.clearRect(0, 0, canvas.width, canvas.height);

    const categories = Object.keys(revenueData);
    const values = Object.values(revenueData);
    
    const maxRevenue = Math.max(...values, 0); 
    const maxVal = maxRevenue > 0 ? maxRevenue : 5000000; 
    
    const chartHeight = canvas.height - 50; 
    const barWidth = 60;
    const spacing = 70;
    const startX = 60;

    ctx.strokeStyle = "#cbd5e1";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(startX - 10, 10);
    ctx.lineTo(startX - 10, chartHeight); 
    ctx.lineTo(canvas.width - 20, chartHeight); 
    ctx.stroke();

    categories.forEach((category, index) => {
        const currentAmount = values[index] || 0;
        const calculatedBarHeight = (currentAmount / maxVal) * (chartHeight - 40);
        const x = startX + index * (barWidth + spacing);
        
        let y = chartHeight - calculatedBarHeight;
        if (isNaN(y) || !isFinite(y)) {
            y = chartHeight;
        }

        let gradient = ctx.createLinearGradient(x, y, x, chartHeight);
        if (category === "Standard") { gradient.addColorStop(0, '#3498db'); gradient.addColorStop(1, '#2980b9'); }
        else if (category === "VIP") { gradient.addColorStop(0, '#9b59b6'); gradient.addColorStop(1, '#8e44ad'); }
        else { gradient.addColorStop(0, '#e67e22'); gradient.addColorStop(1, '#d35400'); } 

        ctx.fillRect(x, y, barWidth, calculatedBarHeight);

        ctx.fillStyle = "#4a5568";
        ctx.font = "bold 12px Arial";
        ctx.textAlign = "center";
        ctx.fillText(category, x + barWidth / 2, chartHeight + 20);

        ctx.fillStyle = "#2c3e50";
        ctx.font = "11px Arial";
        ctx.fillText(currentAmount > 0 ? (currentAmount / 1000000).toFixed(1) + "M" : "0đ", x + barWidth / 2, y - 8);
    });
}