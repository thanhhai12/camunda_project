document.addEventListener("DOMContentLoaded", () => {
    const issueForm = document.getElementById("issueForm");
    let processId = null; // Variable to store the process ID

    // Get error message div
    const errorMessageDiv = document.getElementById("error-message");

    // Start process on form submission
    issueForm.addEventListener("submit", async (event) => {
        event.preventDefault(); // Prevent the default form submission behavior
        console.log("Submit button clicked");

        // Clear any previous error messages
        errorMessageDiv.textContent = '';

        // Collect form data with new fields
        const formData = {
            requestTitle: document.getElementById("requestTitle").value, // Dynamically fetch from form field
            requestType: document.getElementById("requestType").value,   // Dynamically fetch from form field
            requestDetails: document.getElementById("requestDetails").value // Dynamically fetch from form field
        };

        try {
            // Step 1: Start the process by calling the backend /start-process API
            console.log("Starting the process...");
            const startProcessResponse = await fetch("/start-process", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                },
                body: JSON.stringify(formData)
            });

            // Log the raw response text to check its content
            const responseText = await startProcessResponse.text();
            console.log("Raw Start Process Response:", responseText); // Log the raw response text

            if (startProcessResponse.ok) {
                let result;
                try {
                    result = JSON.parse(responseText); // Try parsing the response as JSON
                    processId = result.processId; // Store the process ID
                    console.log(`Process started successfully with ID: ${processId}`);
                    alert(`Process started successfully with ID: ${processId}`);
                    localStorage.setItem('processId', processId); // Store the processId in localStorage
                } catch (error) {
                    console.error("Error parsing JSON response:", error);
                    errorMessageDiv.textContent = "Error parsing server response.";
                    return;
                }
            } else {
                console.error("Error starting process:", responseText);
                errorMessageDiv.textContent = "Error starting process: " + (responseText || "Unknown error");
                return;
            }

            // Step 2: Now call the task API using the stored processId
            const taskData = {
                requestTitle: formData.requestTitle,
                requestType: formData.requestType,
                requestDetails: formData.requestDetails
            };

            console.log("Submitting the task...");
            const taskResponse = await fetch(`/api/tasks/process/${processId}/submit-request`, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                },
                body: JSON.stringify(taskData)
            });

            // Log the raw response text for task submission
            const taskResponseText = await taskResponse.text();
            console.log("Raw Task Response:", taskResponseText); // Log the raw response text

            // Check if the response is not empty and try to parse it as JSON
            if (taskResponse.ok) {
                if (taskResponseText) {
                    // Try parsing the response as JSON
                    try {
                        const taskResult = JSON.parse(taskResponseText);
                        console.log("Task submitted successfully:", taskResult);
                    } catch (parseError) {
                        console.error("Error parsing task response:", parseError);
                        errorMessageDiv.textContent = "Error parsing task response: " + taskResponseText;
                        return;
                    }
                } else {
                    // If the response is empty but the status is OK, assume success
                    console.log("Task submitted");
                }
            } else {
                // Handle failed task submission
                const error = taskResponseText || "Unknown error";
                console.error("Error submitting task:", error);
                errorMessageDiv.textContent = "Error submitting request: " + error;
            }

            // Redirect to forward.html after task submission
            localStorage.setItem('formData', JSON.stringify(formData)); // Store the form data in localStorage
            window.location.href = 'forward.html'; // Redirect to forward.html

        } catch (error) {
            // Log the complete error in case of network issues or unexpected errors
            console.error("Unexpected error:", error);
            errorMessageDiv.textContent = "There was an error submitting your request. Please try again.";
        }
    });
});
