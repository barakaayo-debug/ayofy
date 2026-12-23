
const express = require("express");
const path = require("path");

const app = express();
const PORT = process.env.PORT || 3000;
const YOUTUBE_API_KEY = process.env.YOUTUBE_API_KEY;

app.use(express.json());
app.use(express.static(__dirname));

app.get("/api/health", (req, res) => {
  res.json({
    status: "AYOFY API is running"
  });
});

// YouTube Trending API
app.get("/api/youtube-trending", async (req, res) => {
  try {
    if (!YOUTUBE_API_KEY) {
      return res.status(503).json({
        error: "YouTube API key is not configured"
      });
    }

    const region = String(req.query.region || "TZ")
      .toUpperCase()
      .replace(/[^A-Z]/g, "")
      .slice(0, 2) || "TZ";

    const params = new URLSearchParams({
      part: "snippet,contentDetails,statistics",
      chart: "mostPopular",
      regionCode: region,
      maxResults: "50",
      key: YOUTUBE_API_KEY
    });

    const response = await fetch(
      "https://www.googleapis.com/youtube/v3/videos?" + params
    );

    const data = await response.json();

    if (!response.ok) {
      return res.status(response.status).json({
        error: data.error?.message || "YouTube request failed"
      });
    }

    const videos = (data.items || [])
      .map(video => {
        const duration = video.contentDetails?.duration || "";
        const match = duration.match(
          /PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/
        );

        const seconds = match
          ? Number(match[1] || 0) * 3600 +
            Number(match[2] || 0) * 60 +
            Number(match[3] || 0)
          : 0;

        return {
          id: video.id,
          title: video.snippet?.title || "",
          channel: video.snippet?.channelTitle || "",
          thumbnail:
            video.snippet?.thumbnails?.high?.url ||
            video.snippet?.thumbnails?.medium?.url ||
            "",
          views: Number(video.statistics?.viewCount || 0),
          durationSeconds: seconds,
          url: "https://www.youtube.com/watch?v=" + video.id
        };
      })
      .filter(video =>
        video.durationSeconds > 0 &&
        video.durationSeconds <= 180
      );

    res.json({ videos });

  } catch (error) {
    console.error("YouTube API error:", error);

    res.status(500).json({
      error: "Unable to load YouTube trending videos"
    });
  }
});

app.get("*", (req, res) => {
  res.sendFile(path.join(__dirname, "index.html"));
});

app.listen(PORT, () => {
  console.log("AYOFY running on port " + PORT);
});
