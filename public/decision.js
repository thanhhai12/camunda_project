document.addEventListener("DOMContentLoaded", () => {
    // Retrieve the form data (submission info) from localStorage
    const formData = JSON.parse(localStorage.getItem('formData'));

    // If formData exists, display the submission information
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

    // Function to handle decision-making (Approve/Reject)
    window.makeDecision = async (decisionType) => {
        const processId = localStorage.getItem('processId'); // Retrieve the processId from localStorage
        if (!processId) {
            alert("Không có thông tin đơn. Vui lòng thử lại.");
            return;
        }

        // If decision is Reject, capture the reason
        let reason = "";
        if (decisionType === "reject") {
            reason = document.getElementById('rejectReason').value; // Get the reason from textarea
            if (!reason) {
                alert("Vui lòng nhập lý do từ chối.");
                return;
            }
        }

        // Prepare the data to send in the request
        const decisionData = {
            decision: decisionType,  // 'approve' or 'reject'
            reason: reason,          // Only populated if it's a reject decision
            processId: processId     // Process ID to identify the request
        };

        try {
            // Send the decision to the backend through the proxy
            const response = await fetch(`/api/tasks/process/${processId}/decision-request`, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                },
                body: JSON.stringify(decisionData)
            });

            const responseText = await response.text();
            console.log("Decision Response:", responseText);

            if (response.ok) {
                // If successful, redirect to decision confirmation page
                alert("Đơn đã được phê duyệt!");
                window.location.href = 'decision.html'; // Redirect to decision page
            } else {
                // If there is an issue with the response
                console.error("Error response:", responseText);
                alert("Có lỗi xảy ra khi phê duyệt đơn. Vui lòng thử lại.");
            }
        } catch (error) {
            console.error("Error in decision submission:", error);
            alert("Đã có lỗi xảy ra khi phê duyệt đơn. Vui lòng thử lại.");
        }
    };
});
