/* =============================================
   AIRLINE RESERVATION SYSTEM - Passengers Module
   ============================================= */

const Passengers = (function () {
    'use strict';

    function init() {
        loadPassengers();
        setupEvents();
        checkUrlParams();
    }

    function loadPassengers() {
        const passengers = Storage.getPassengers();
        renderTable(passengers);
        document.getElementById('totalPassengers').textContent = passengers.length;
    }

    function setupEvents() {
        const searchInput = document.getElementById('passengerSearch');
        if (searchInput) {
            searchInput.addEventListener('keyup', function () {
                filterPassengers();
            });
        }

        // Add passenger
        const addBtn = document.getElementById('addPassengerBtn');
        if (addBtn) {
            addBtn.addEventListener('click', openAddModal);
        }

        // Save passenger
        const saveBtn = document.getElementById('savePassengerBtn');
        if (saveBtn) {
            saveBtn.addEventListener('click', savePassenger);
        }

        // Close modal
        document.querySelectorAll('.modal-close, .modal-cancel').forEach(btn => {
            btn.addEventListener('click', function () {
                closeModal('passengerModal');
            });
        });
    }

    function checkUrlParams() {
        const params = App.getUrlParams();
        if (params.search) {
            const searchInput = document.getElementById('passengerSearch');
            if (searchInput) {
                searchInput.value = params.search;
                filterPassengers();
            }
        }
    }

    function filterPassengers() {
        const query = document.getElementById('passengerSearch').value.trim();
        const passengers = query ? Storage.searchPassengers(query) : Storage.getPassengers();
        renderTable(passengers);
    }

    function renderTable(passengers) {
        const tbody = document.getElementById('passengerTableBody');
        if (!tbody) return;

        if (passengers.length === 0) {
            tbody.innerHTML = `<tr><td colspan="8"><div class="empty-state"><i class="fas fa-users"></i><h3>No Passengers Found</h3></div></td></tr>`;
            return;
        }

        let html = '';
        passengers.forEach(p => {
            const statusClass = p.bookingStatus === 'Confirmed' ? 'confirmed' : 'cancelled';
            html += `
                <tr>
                    <td>${p.passengerId}</td>
                    <td><strong>${p.fullName}</strong></td>
                    <td>${p.passport}</td>
                    <td>${p.phone}</td>
                    <td>${p.email}</td>
                    <td>${p.flightNumber}</td>
                    <td>${p.seatNumber}</td>
                    <td><span class="status-badge ${statusClass}">${p.bookingStatus}</span></td>
                    <td>
                        <button class="btn btn-sm btn-primary" onclick="Passengers.editPassenger('${p.passengerId}')">
                            <i class="fas fa-edit"></i>
                        </button>
                        <button class="btn btn-sm btn-danger" onclick="Passengers.deletePassenger('${p.passengerId}')">
                            <i class="fas fa-trash"></i>
                        </button>
                    </td>
                </tr>
            `;
        });
        tbody.innerHTML = html;
    }

    function openAddModal() {
        document.getElementById('passengerModalTitle').textContent = 'Add Passenger';
        document.getElementById('passengerForm').reset();
        document.getElementById('editPassengerId').value = '';
        openModal('passengerModal');
    }

    function editPassenger(passengerId) {
        const passengers = Storage.getPassengers();
        const p = passengers.find(p => p.passengerId === passengerId);
        if (!p) return;

        document.getElementById('passengerModalTitle').textContent = 'Edit Passenger - ' + passengerId;
        document.getElementById('editPassengerId').value = passengerId;
        document.getElementById('p_name').value = p.fullName;
        document.getElementById('p_passport').value = p.passport;
        document.getElementById('p_phone').value = p.phone;
        document.getElementById('p_email').value = p.email;
        document.getElementById('p_address').value = p.address || '';
        document.getElementById('p_flight').value = p.flightNumber;
        document.getElementById('p_seat').value = p.seatNumber;
        document.getElementById('p_status').value = p.bookingStatus;
        openModal('passengerModal');
    }

    function savePassenger() {
        const editId = document.getElementById('editPassengerId').value;
        const data = {
            fullName: document.getElementById('p_name').value.trim(),
            passport: document.getElementById('p_passport').value.trim(),
            phone: document.getElementById('p_phone').value.trim(),
            email: document.getElementById('p_email').value.trim(),
            address: document.getElementById('p_address').value.trim(),
            flightNumber: document.getElementById('p_flight').value.trim(),
            seatNumber: document.getElementById('p_seat').value.trim(),
            bookingStatus: document.getElementById('p_status').value
        };

        for (let key in data) {
            if (!data[key] && key !== 'address') {
                App.showToast('Please fill in all required fields', 'error');
                return;
            }
        }

        if (editId) {
            Storage.updatePassenger(editId, data);
            App.addNotification('Passenger ' + editId + ' updated', 'success');
        } else {
            const passenger = Storage.addPassenger(data);
            App.addNotification('Passenger ' + passenger.passengerId + ' added', 'success');
        }

        closeModal('passengerModal');
        loadPassengers();
    }

    function deletePassenger(passengerId) {
        if (confirm('Delete passenger ' + passengerId + '?')) {
            Storage.deletePassenger(passengerId);
            App.addNotification('Passenger deleted', 'warning');
            loadPassengers();
        }
    }

    function openModal(id) {
        document.getElementById(id).classList.add('active');
    }

    function closeModal(id) {
        document.getElementById(id).classList.remove('active');
    }

    return {
        init,
        editPassenger,
        deletePassenger,
        closeModal
    };
})();

document.addEventListener('DOMContentLoaded', Passengers.init);
