document.addEventListener("DOMContentLoaded", () => {
    // Retrieve form data from localStorage
    const formData = JSON.parse(localStorage.getItem('formData'));

    // If data exists, populate the form with the submission info
    const applicationView = document.getElementById('application-view');
    if (formData) {
        applicationView.innerHTML = `
            <p><strong>Tiêu đề yêu cầu:</strong> ${formData.requestTitle}</p>
            <p><strong>Chi tiết yêu cầu:</strong> ${formData.requestDetails}</p>
            <p><strong>Loại yêu cầu:</strong> ${formData.requestType}</p>
        `;
    } else {
        applicationView.innerHTML = 'Không có dữ liệu yêu cầu.';
    }

    // Function to handle the task submission when clicking "Chuyển tiếp"
    window.forwardApplication = async () => {
        const officerId = document.getElementById('departmentSelect').value; // Get the selected department (officerId)
        const days = document.getElementById('daysInput').value; // Get the number of days input

        // Ensure that both officerId and days are provided
        if (!officerId || !days) {
            alert("Vui lòng chọn bộ phận và nhập số ngày.");
            return;
        }

        // Prepare the data to send in the request
        const taskData = {
            officerId: officerId, // The department selected by the user
            days: days // Number of days entered by the user
        };

        try {
            // Retrieve the processId from localStorage
            const processId = localStorage.getItem('processId'); // Make sure processId is saved in localStorage

            if (!processId) {
                console.error("processId is missing in localStorage");
                alert("Có lỗi xảy ra khi lấy thông tin đơn. Vui lòng thử lại.");
                return;
            }

            // Make the API call to assign the task using processId
            const response = await fetch(`/api/tasks/process/${processId}/assign-request`, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                },
                body: JSON.stringify(taskData)
            });

            const responseText = await response.text(); // Get raw response text
            console.log("Assign Task Response:", responseText); // Log the response from the API

            if (response.ok) {
                // If the response is OK, redirect to the forward page
                alert("Đơn đã được chuyển tiếp thành công!");
                window.location.href = 'decision.html'; // Redirect to decision page
            } else {
                // If there's an issue with the response, log the error details
                console.error("Error response status:", response.status);
                console.error("Error response text:", responseText);
                alert("Có lỗi xảy ra khi chuyển tiếp đơn. Vui lòng thử lại.");
            }
        } catch (error) {
            // Log the error details if an exception is thrown
            console.error("Error in task submission:", error);
            alert("Đã có lỗi xảy ra khi chuyển tiếp đơn. Vui lòng thử lại.");
        }
    };
});
