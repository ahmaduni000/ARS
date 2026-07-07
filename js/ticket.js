/* =============================================
   AIRLINE RESERVATION SYSTEM - Ticket Module
   ============================================= */

const Ticket = (function () {
    'use strict';

    function init() {
        checkUrlParams();
        setupEvents();
    }

    function setupEvents() {
        // Search ticket
        const searchBtn = document.getElementById('ticketSearchBtn');
        if (searchBtn) {
            searchBtn.addEventListener('click', searchTicket);
        }

        const searchInput = document.getElementById('ticketSearchInput');
        if (searchInput) {
            searchInput.addEventListener('keyup', function (e) {
                if (e.key === 'Enter') searchTicket();
            });
        }

        // Print ticket
        const printBtn = document.getElementById('printTicketBtn');
        if (printBtn) {
            printBtn.addEventListener('click', function () {
                App.printElement('ticketContent');
            });
        }

        // Download ticket as HTML
        const downloadBtn = document.getElementById('downloadTicketBtn');
        if (downloadBtn) {
            downloadBtn.addEventListener('click', downloadTicket);
        }
    }

    function checkUrlParams() {
        const params = App.getUrlParams();
        if (params.booking) {
            document.getElementById('ticketSearchInput').value = params.booking;
            searchTicket(params.booking);
        }
    }

    function searchTicket(query) {
        const searchInput = document.getElementById('ticketSearchInput');
        const q = (query || searchInput.value).trim();

        if (!q) {
            App.showToast('Please enter a Booking ID', 'error');
            return;
        }

        let booking = Storage.getBooking(q);

        if (!booking) {
            const bookings = Storage.searchBookings(q);
            if (bookings.length > 0) {
                booking = bookings[0];
            }
        }

        if (!booking) {
            App.showToast('No booking found with ID: ' + q, 'error');
            document.getElementById('ticketResult').style.display = 'none';
            return;
        }

        generateTicket(booking);
    }

    function generateTicket(booking) {
        const flight = Storage.getFlight(booking.flightNumber);

        document.getElementById('t_bookingId').textContent = booking.bookingId;
        document.getElementById('t_passenger').textContent = booking.passengerName;
        document.getElementById('t_airline').textContent = flight ? flight.airline : 'SkyWings Airlines';
        document.getElementById('t_flight').textContent = booking.flightNumber;
        document.getElementById('t_departure').textContent = booking.departure || (flight ? flight.departure : 'N/A');
        document.getElementById('t_destination').textContent = booking.destination || (flight ? flight.destination : 'N/A');
        document.getElementById('t_date').textContent = App.formatDate(booking.travelDate || booking.bookingDate);
        document.getElementById('t_departureTime').textContent = flight ? App.formatTime(flight.departureTime) : 'N/A';
        document.getElementById('t_arrivalTime').textContent = flight ? App.formatTime(flight.arrivalTime) : 'N/A';
        document.getElementById('t_seat').textContent = booking.seatNumber;
        document.getElementById('t_gate').textContent = flight ? flight.gate : 'N/A';
        document.getElementById('t_class').textContent = booking.travelClass || 'Economy';
        document.getElementById('t_price').textContent = App.formatCurrencyUSD(booking.grandTotal || booking.baseFare || 0);
        document.getElementById('t_status').innerHTML = `<span class="status-badge ${booking.bookingStatus.toLowerCase()}">${booking.bookingStatus}</span>`;

        // QR Code placeholder
        const qrContainer = document.getElementById('t_qrCode');
        qrContainer.innerHTML = `
            <div style="width: 100px; height: 100px; background: var(--bg); border-radius: 8px; display: flex; align-items: center; justify-content: center; flex-direction: column; border: 2px dashed var(--gray-light);">
                <i class="fas fa-qrcode" style="font-size: 36px; color: var(--primary);"></i>
                <span style="font-size: 8px; color: var(--text-light); margin-top: 4px;">${booking.bookingId}</span>
            </div>
        `;

        document.getElementById('ticketResult').style.display = 'block';

        // Scroll to ticket
        document.getElementById('ticketResult').scrollIntoView({ behavior: 'smooth', block: 'start' });
    }

    function downloadTicket() {
        const content = document.getElementById('ticketContent');
        if (!content) return;

        const bookingId = document.getElementById('t_bookingId').textContent;
        const win = window.open('', '', 'width=800,height=600');
        win.document.write(`
            <html>
                <head>
                    <title>Boarding Pass - ${bookingId}</title>
                    <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.4.0/css/all.min.css">
                    <link href="https://fonts.googleapis.com/css2?family=Poppins:wght@300;400;500;600;700&display=swap" rel="stylesheet">
                    <style>
                        body { font-family: 'Poppins', sans-serif; padding: 30px; }
                        .ticket { max-width: 700px; margin: 0 auto; border: 2px solid #1a237e; border-radius: 12px; overflow: hidden; }
                        .ticket-header { background: #1a237e; color: #fff; padding: 20px; display: flex; justify-content: space-between; align-items: center; }
                        .ticket-body { padding: 20px; }
                        .ticket-footer { background: #f5f5f5; padding: 15px 20px; text-align: center; font-size: 12px; color: #666; }
                        table { width: 100%; }
                        td { padding: 8px 12px; }
                        .label { color: #666; font-size: 12px; }
                        .value { font-weight: 600; font-size: 14px; }
                    </style>
                </head>
                <body>
                    <div class="ticket">
                        <div class="ticket-header">
                            <div>
                                <h2 style="margin: 0;"><i class="fas fa-plane"></i> SkyWings Airlines</h2>
                                <p style="margin: 5px 0 0; opacity: 0.8;">Boarding Pass</p>
                            </div>
                            <div style="text-align: right;">
                                <div style="font-size: 12px; opacity: 0.8;">${document.getElementById('t_bookingId').textContent}</div>
                            </div>
                        </div>
                        <div class="ticket-body">
                            ${content.innerHTML}
                        </div>
                        <div class="ticket-footer">
                            <p>Thank you for choosing SkyWings Airlines. Have a pleasant flight!</p>
                            <p style="margin-top: 5px;">Generated on ${new Date().toLocaleDateString()}</p>
                        </div>
                    </div>
                </body>
            </html>
        `);
        win.document.close();
    }

    return {
        init,
        searchTicket
    };
})();

document.addEventListener('DOMContentLoaded', Ticket.init);
