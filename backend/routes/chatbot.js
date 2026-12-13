const express = require("express");
const { answerChat } = require("../services/chatbot");

const router = express.Router();

router.post("/", async (req, res) => {
  const message = String(req.body.message || "").trim();
  const phoneNumber = String(req.body.phoneNumber || "").trim();

  if (!message) {
    return res.status(400).json({ message: "message is required" });
  }

  try {
    const answer = await answerChat(message, phoneNumber);
    res.json(answer);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

module.exports = router;
