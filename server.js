const express = require("express");
const bodyParser = require("body-parser");
const axios = require("axios");
const path = require("path");
const cors = require("cors");
const multer = require("multer");
const fs = require("fs");
const FormData = require("form-data");

const app = express();
const PORT = 3000; // Front-end server port

// Backend base URL for Camunda (adjust based on your deployment)
const CAMUNDA_BASE_URL = "http://localhost:8080/engine-rest"; // Correct base URL

// CORS Configuration
app.use(cors({
    origin: 'http://localhost:3000', // Allow only localhost:3000
    methods: 'GET,POST,PUT,DELETE', // Allowed methods
    allowedHeaders: 'Content-Type' // Allowed headers
})); // Enable Cross-Origin Resource Sharing for all routes

// Middleware
app.use(bodyParser.json());
app.use(bodyParser.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, "public"))); // Serve static files

// Set up multer for file upload
const upload = multer({ dest: "uploads/" }); // Temporary folder for uploads

// Helper function to move a file to the specified destination
const moveFile = (tempPath, targetPath) => {
    return new Promise((resolve, reject) => {
        const readStream = fs.createReadStream(tempPath);
        const writeStream = fs.createWriteStream(targetPath);
        readStream.pipe(writeStream);
        writeStream.on("finish", resolve);
        writeStream.on("error", reject);
    });
};

// Endpoint to deploy BPMN and form files to Camunda
app.post("/deploy", upload.fields([
    { name: "bpmnFile", maxCount: 1 },
    { name: "formFileUserSubmit", maxCount: 1 },
    { name: "formFileStaffAssign", maxCount: 1 },
    { name: "formFileOfficerDecision", maxCount: 1 }
]), async (req, res) => {
    console.log("Request to /deploy received");

    if (!req.files || !req.files.bpmnFile) {
        return res.status(400).json({ message: "BPMN file is required." });
    }

    try {
        // Define target paths (adjust to your directory structure)
        const bpmnDestination = path.join(__dirname, "resources", "bpmn", "request.bpmn");
        const userSubmitFormDestination = path.join(__dirname, "resources", "forms", "user_submit.form");
        const staffAssignFormDestination = path.join(__dirname, "resources", "forms", "staff_assign.form");
        const officerDecisionFormDestination = path.join(__dirname, "resources", "forms", "officer_decision.form");

        // Move files from multer's temporary folder to the desired destination
        console.log("Moving files to target destinations...");
        await moveFile(req.files.bpmnFile[0].path, bpmnDestination);
        if (req.files.formFileUserSubmit) {
            await moveFile(req.files.formFileUserSubmit[0].path, userSubmitFormDestination);
        }
        if (req.files.formFileStaffAssign) {
            await moveFile(req.files.formFileStaffAssign[0].path, staffAssignFormDestination);
        }
        if (req.files.formFileOfficerDecision) {
            await moveFile(req.files.formFileOfficerDecision[0].path, officerDecisionFormDestination);
        }

        // Create a new FormData object for deployment
        const form = new FormData();
        form.append("deployment-name", "my-deployment");
        form.append("bpmn20Xml", fs.createReadStream(bpmnDestination));

        // Optional: If form files exist, include them
        if (fs.existsSync(userSubmitFormDestination)) {
            form.append("form-file-user-submit", fs.createReadStream(userSubmitFormDestination));
        }
        if (fs.existsSync(staffAssignFormDestination)) {
            form.append("form-file-staff-assign", fs.createReadStream(staffAssignFormDestination));
        }
        if (fs.existsSync(officerDecisionFormDestination)) {
            form.append("form-file-officer-decision", fs.createReadStream(officerDecisionFormDestination));
        }

        // Deploy the BPMN and form files
        console.log("Deploying BPMN and form to Camunda...");
        const response = await axios.post(
            `${CAMUNDA_BASE_URL}/deployment/create`,
            form,
            {
                headers: {
                    ...form.getHeaders(),
                },
            }
        );

        console.log("Deployment Response:", response.data);

        // Return the deployment result to the client
        res.status(200).json(response.data);
    } catch (error) {
        console.error("Error deploying BPMN and form:", error.message);
        res.status(error.response ? error.response.status : 500).send(
            error.response ? error.response.data : "Internal Server Error"
        );
    }
});

// Endpoint to start the process (e.g., via /start-process API)
app.post("/start-process", async (req, res) => {
    console.log("Request to /start-process received");

    const startProcessUrl = `http://localhost:8080/api/process/start_request`;  // Correct URL

    try {
        // Make the request to Camunda to start the process
        const response = await axios.post(startProcessUrl, req.body, {
            headers: { "Content-Type": "application/json" },
        });

        // Log the response from Camunda
        console.log("Camunda Response:", response.data);  // Log the entire response

        // Check if processId is returned in the response (it's a string in this case)
        const processIdMatch = response.data.match(/ID: (\S+)/); // Extract the processId from the string

        // If the processId is found, return it
        const processId = processIdMatch ? processIdMatch[1] : null;

        console.log(`Process ID: ${processId}`);

        if (!processId) {
            return res.status(400).json({ message: "processId not found in response from Camunda", response: response.data });
        }

        // Return the processId to the frontend
        res.status(200).json({ processId });
    } catch (error) {
        console.error("Error starting process:", error.message);
        console.error("Error response data:", error.response ? error.response.data : "No response data");
        res.status(error.response ? error.response.status : 500).send(
            error.response ? error.response.data : "Internal Server Error"
        );
    }
});

// Proxy the task submission route (using processId to complete the task)
app.post("/api/tasks/process/:processId/submit-request", async (req, res) => {
    const { processId } = req.params;  // Get the processId from the URL parameter
    const taskData = req.body;         // Get the task data from the request body

    console.log("Submitting task for processId:", processId);

    // Construct the Camunda task URL using the processId
    const taskUrl = `${CAMUNDA_BASE_URL}/engine/default/task?processInstanceId=${processId}`;

    try {
        // Fetch tasks related to the processId
        const taskResponse = await axios.get(taskUrl);

        // Log the task response to understand its structure
        console.log("Task Response Data:", taskResponse.data);

        if (!taskResponse.data || taskResponse.data.length === 0) {
            return res.status(404).json({ message: "No task found for the given processId" });
        }

        const taskId = taskResponse.data[0].id;  // Get the first task's ID (or adjust as needed)
        console.log("Task ID:", taskId);

        // Construct the task completion URL
        const taskCompleteUrl = `${CAMUNDA_BASE_URL}/engine/default/task/${taskId}/complete`;

        // Send a request to complete the task in Camunda
        const taskCompletionResponse = await axios.post(taskCompleteUrl, taskData, {
            headers: { "Content-Type": "application/json" },
        });

        // Log the task completion response to see if it's empty or successful
        console.log("Task Completion Response:", taskCompletionResponse.data);

        // Return the task completion response to the frontend
        res.status(taskCompletionResponse.status).json(taskCompletionResponse.data);
    } catch (error) {
        console.error("Error submitting task:", error.message);
        console.error("Error response data:", error.response ? error.response.data : "No response data");
        res.status(error.response ? error.response.status : 500).send(
            error.response ? error.response.data : "Internal Server Error"
        );
    }
});

app.post("/api/tasks/process/:processId/assign-request", async (req, res) => {
    const { processId } = req.params;  // Get the processId from the URL parameter
    const taskData = req.body;         // Get the task data from the request body

    console.log("Submitting task for processId:", processId);

    // Construct the Camunda task URL using the processId
    const taskUrl = `${CAMUNDA_BASE_URL}/engine/default/task?processInstanceId=${processId}`;

    try {
        // Fetch tasks related to the processId
        const taskResponse = await axios.get(taskUrl);

        // Log the task response to understand its structure
        console.log("Task Response Data:", taskResponse.data);

        if (!taskResponse.data || taskResponse.data.length === 0) {
            return res.status(404).json({ message: "No task found for the given processId" });
        }

        const taskId = taskResponse.data[0].id;  // Get the first task's ID
        console.log("Task ID:", taskId);

        // Construct the task completion URL
        const taskCompleteUrl = `${CAMUNDA_BASE_URL}/engine/default/task/${taskId}/complete`;

        // Send a request to complete the task in Camunda
        const taskCompletionResponse = await axios.post(taskCompleteUrl, taskData, {
            headers: { "Content-Type": "application/json" },
        });

        // Log the task completion response
        console.log("Task Completion Response:", taskCompletionResponse.data);

        // If the task is completed successfully, return the response to the frontend
        if (taskCompletionResponse.status === 200) {
            return res.status(200).json({ message: "Task completed successfully", data: taskCompletionResponse.data });
        } else {
            return res.status(taskCompletionResponse.status).json({ message: "Error completing task", data: taskCompletionResponse.data });
        }
    } catch (error) {
        console.error("Error submitting task:", error.message);
        console.error("Error response data:", error.response ? error.response.data : "No response data");
        res.status(error.response ? error.response.status : 500).send(
            error.response ? error.response.data : "Internal Server Error"
        );
    }
});

app.post("/api/tasks/process/:processId/decision-request", async (req, res) => {
    const { processId } = req.params;  // Get the processId from the URL parameter
    const { decision, reason } = req.body;  // Get the decision and reason from the request body

    console.log("Received decision:", decision, "for processId:", processId);

    try {
        // Construct the task URL to get the tasks related to the process
        const taskUrl = `${CAMUNDA_BASE_URL}/engine/default/task?processInstanceId=${processId}`;
        const taskResponse = await axios.get(taskUrl);

        if (!taskResponse.data || taskResponse.data.length === 0) {
            return res.status(404).json({ message: "No task found for the given processId" });
        }

        const taskId = taskResponse.data[0].id; // Get the first task's ID
        console.log("Task ID:", taskId);

        // Construct the task completion URL
        const taskCompleteUrl = `${CAMUNDA_BASE_URL}/engine/default/task/${taskId}/complete`;

        // Prepare the task data with decision and reason
        const taskData = {
            variables: {
                decision: { value: decision, type: 'String' },
                reason: { value: reason, type: 'String' }
            }
        };

        // Send the request to complete the task in Camunda with decision and reason
        const taskCompletionResponse = await axios.post(taskCompleteUrl, taskData, {
            headers: { "Content-Type": "application/json" },
        });

        console.log("Task Completion Response:", taskCompletionResponse.data);

        // Return the task completion response to the frontend
        res.status(taskCompletionResponse.status).json(taskCompletionResponse.data);

    } catch (error) {
        console.error("Error processing decision:", error.message);
        res.status(error.response ? error.response.status : 500).send(error.response ? error.response.data : "Internal Server Error");
    }
});






// Serve the front-end
app.get("/", (req, res) => {
    res.sendFile(path.join(__dirname, "public/index.html"));
});

// Start the server
app.listen(PORT, () => {
    console.log(`Server is running on http://localhost:${PORT}`);
});
