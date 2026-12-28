const express = require("express");
const router = express.Router();
const db = require("../utils/dbConnection");

// Allowed status values
const allowedStatus = ["Pending", "Ongoing", "Completed"];

// 1. GET ALL MODULES
router.get("/", async (req, res) => {
    try {
        const sql = "SELECT * FROM modules";
        const [result] = await db.execute(sql);

        res.status(200).json({
            message: "Modules fetched successfully",
            data: result
        });
    } catch (error) {
        res.status(500).json({
            message: "Error fetching modules",
            error: error.message
        });
    }
});

// 2. GET MODULE BY ID
router.get("/:id", async (req, res) => {
    try {
        const { id } = req.params;

        const sql = "SELECT * FROM modules WHERE module_id = ?";
        const [result] = await db.execute(sql, [id]);

        if (result.length === 0) {
            return res.status(404).json({
                message: "Module not found"
            });
        }

        res.status(200).json({
            message: "Module fetched successfully",
            data: result[0]
        });
    } catch (error) {
        res.status(500).json({
            message: "Error fetching module",
            error: error.message
        });
    }
});

// 3. INSERT NEW MODULE
router.post("/", async (req, res) => {
    try {
        const {
            course_id,
            module_name,
            description,
            planned_hours,
            status
        } = req.body;

        if (!course_id || !module_name || planned_hours === undefined) {
            return res.status(400).json({
                message: "course_id, module_name and planned_hours are required"
            });
        }

        if (
            !Number.isFinite(Number(planned_hours)) ||
            Number(planned_hours) < 0
        ) {
            return res.status(400).json({
                message: "planned_hours must be a non-negative number"
            });
        }

        if (status && !allowedStatus.includes(status)) {
            return res.status(400).json({
                message: "Invalid status"
            });
        }

        const sql = `
            INSERT INTO modules
            (course_id, module_name, description, planned_hours, status)
            VALUES (?, ?, ?, ?, ?)
        `;

        const [result] = await db.execute(sql, [
            course_id,
            module_name,
            description || null,
            planned_hours,
            status || "Pending"
        ]);

        res.status(201).json({
            message: "Module inserted successfully",
            module_id: result.insertId
        });
    } catch (error) {
        res.status(500).json({
            message: "Error inserting module",
            error: error.message
        });
    }
});

// 4. UPDATE COMPLETE MODULE
router.put("/:id", async (req, res) => {
    try {
        const { id } = req.params;

        const {
            course_id,
            module_name,
            description,
            planned_hours,
            status
        } = req.body;

        if (
            !course_id ||
            !module_name ||
            planned_hours === undefined ||
            !status
        ) {
            return res.status(400).json({
                message: "All module fields are required"
            });
        }

        if (
            !Number.isFinite(Number(planned_hours)) ||
            Number(planned_hours) < 0
        ) {
            return res.status(400).json({
                message: "planned_hours must be a non-negative number"
            });
        }

        if (!allowedStatus.includes(status)) {
            return res.status(400).json({
                message: "Invalid status"
            });
        }

        const sql = `
            UPDATE modules
            SET course_id = ?,
                module_name = ?,
                description = ?,
                planned_hours = ?,
                status = ?
            WHERE module_id = ?
        `;

        const [result] = await db.execute(sql, [
            course_id,
            module_name,
            description || null,
            planned_hours,
            status,
            id
        ]);

        if (result.affectedRows === 0) {
            return res.status(404).json({
                message: "Module not found"
            });
        }

        res.status(200).json({
            message: "Module updated successfully"
        });
    } catch (error) {
        res.status(500).json({
            message: "Error updating module",
            error: error.message
        });
    }
});

// 5. PARTIAL UPDATE MODULE
router.patch("/:id", async (req, res) => {
    try {
        const { id } = req.params;

        const allowedFields = [
            "course_id",
            "module_name",
            "description",
            "planned_hours",
            "status"
        ];

        const updates = [];
        const values = [];

        for (const field of allowedFields) {
            if (Object.prototype.hasOwnProperty.call(req.body, field)) {

                if (
                    field === "status" &&
                    !allowedStatus.includes(req.body[field])
                ) {
                    return res.status(400).json({
                        message: "Invalid status"
                    });
                }

                if (
                    field === "planned_hours" &&
                    (
                        !Number.isFinite(Number(req.body[field])) ||
                        Number(req.body[field]) < 0
                    )
                ) {
                    return res.status(400).json({
                        message: "planned_hours must be a non-negative number"
                    });
                }

                updates.push(`${field} = ?`);
                values.push(req.body[field]);
            }
        }

        if (updates.length === 0) {
            return res.status(400).json({
                message: "Provide at least one field to update"
            });
        }

        const sql = `
            UPDATE modules
            SET ${updates.join(", ")}
            WHERE module_id = ?
        `;

        values.push(id);

        const [result] = await db.execute(sql, values);

        if (result.affectedRows === 0) {
            return res.status(404).json({
                message: "Module not found"
            });
        }

        res.status(200).json({
            message: "Module partially updated successfully"
        });
    } catch (error) {
        res.status(500).json({
            message: "Error partially updating module",
            error: error.message
        });
    }
});

// 6. DELETE MODULE
router.delete("/:id", async (req, res) => {
    try {
        const { id } = req.params;

        const sql = "DELETE FROM modules WHERE module_id = ?";
        const [result] = await db.execute(sql, [id]);

        if (result.affectedRows === 0) {
            return res.status(404).json({
                message: "Module not found"
            });
        }

        res.status(200).json({
            message: "Module deleted successfully"
        });
    } catch (error) {
        res.status(500).json({
            message: "Error deleting module",
            error: error.message
        });
    }
});

module.exports = router;
