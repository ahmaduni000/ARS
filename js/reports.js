/* =============================================
   AIRLINE RESERVATION SYSTEM - Reports Module
   ============================================= */

const Reports = (function () {
    'use strict';

    let currentPeriod = 'daily';

    function init() {
        setupEvents();
        loadReport('daily');
    }

    function setupEvents() {
        document.querySelectorAll('.report-tab').forEach(tab => {
            tab.addEventListener('click', function () {
                const period = this.dataset.period;
                document.querySelectorAll('.report-tab').forEach(t => t.classList.remove('active'));
                this.classList.add('active');
                currentPeriod = period;
                loadReport(period);
            });
        });

        const exportBtn = document.getElementById('exportReportBtn');
        if (exportBtn) {
            exportBtn.addEventListener('click', function () {
                const data = Storage.getReportData(currentPeriod);
                App.exportToCSV(data.bookings, currentPeriod + '_bookings_report');
            });
        }
    }

    function loadReport(period) {
        const data = Storage.getReportData(period);

        // Summary cards
        document.getElementById('rpt_total').textContent = data.total;
        document.getElementById('rpt_confirmed').textContent = data.confirmed;
        document.getElementById('rpt_cancelled').textContent = data.cancelled;
        document.getElementById('rpt_revenue').textContent = App.formatCurrencyUSD(data.totalRevenue);

        // Booking list
        renderBookingList(data.bookings);

        // Occupancy chart
        renderOccupancyChart(data.occupancy);

        // Revenue trend
        renderRevenueTrend(period);
    }

    function renderBookingList(bookings) {
        const tbody = document.getElementById('reportBookingsBody');
        if (!tbody) return;

        if (bookings.length === 0) {
            tbody.innerHTML = `<tr><td colspan="7"><div class="empty-state"><i class="fas fa-inbox"></i><h3>No Bookings</h3></div></td></tr>`;
            return;
        }

        let html = '';
        bookings.slice(0, 20).forEach(b => {
            const statusClass = b.bookingStatus === 'Confirmed' ? 'confirmed' : 'cancelled';
            html += `
                <tr>
                    <td>${b.bookingId}</td>
                    <td>${b.passengerName}</td>
                    <td>${b.flightNumber}</td>
                    <td>${b.seatNumber}</td>
                    <td>${b.bookingDate}</td>
                    <td>${App.formatCurrencyUSD(b.grandTotal || 0)}</td>
                    <td><span class="status-badge ${statusClass}">${b.bookingStatus}</span></td>
                </tr>
            `;
        });
        tbody.innerHTML = html;
    }

    function renderOccupancyChart(occupancy) {
        const container = document.getElementById('occupancyChart');
        if (!container) return;

        if (occupancy.length === 0) {
            container.innerHTML = '<p style="color: var(--text-light); text-align: center;">No data available</p>';
            return;
        }

        const maxOccupancy = Math.max(...occupancy.map(o => parseFloat(o.occupancyRate)), 1);
        let html = '';

        occupancy.slice(0, 10).forEach(o => {
            const height = Math.max(4, (parseFloat(o.occupancyRate) / maxOccupancy) * 150);
            const color = parseFloat(o.occupancyRate) > 75 ? 'var(--success)' : parseFloat(o.occupancyRate) > 50 ? 'var(--accent)' : 'var(--danger)';
            html += `
                <div class="chart-bar" style="height: ${height}px; background: ${color};" title="${o.flightId}: ${o.occupancyRate}% occupancy">
                    <span class="chart-value">${o.occupancyRate}%</span>
                    <span class="chart-label">${o.flightId}</span>
                </div>
            `;
        });

        container.innerHTML = html;
    }

    function renderRevenueTrend(period) {
        const container = document.getElementById('revenueChart');
        if (!container) return;

        const bookings = Storage.getBookings();
        const today = new Date();
        let days = 7;
        if (period === 'monthly') days = 30;
        if (period === 'weekly') days = 7;
        if (period === 'daily') days = 7;

        const data = [];
        for (let i = days - 1; i >= 0; i--) {
            const d = new Date(today);
            d.setDate(d.getDate() - i);
            const dateStr = d.toISOString().split('T')[0];
            const dayBookings = bookings.filter(b => b.bookingDate === dateStr);
            const revenue = dayBookings.reduce((sum, b) => sum + (b.grandTotal || 0), 0);
            data.push({
                date: d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
                revenue: revenue,
                count: dayBookings.length
            });
        }

        const maxRevenue = Math.max(...data.map(d => d.revenue), 1);
        let html = '';

        data.forEach(d => {
            const height = Math.max(4, (d.revenue / maxRevenue) * 150);
            html += `
                <div class="chart-bar" style="height: ${height}px; background: var(--secondary);" title="${d.date}: ${App.formatCurrencyUSD(d.revenue)}">
                    <span class="chart-value">${App.formatCurrencyUSD(d.revenue).replace('$', '')}</span>
                    <span class="chart-label">${d.date}</span>
                </div>
            `;
        });

        container.innerHTML = html;
    }

    return {
        init,
        loadReport
    };
})();

document.addEventListener('DOMContentLoaded', Reports.init);
