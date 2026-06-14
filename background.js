// Toggle reader view on toolbar click or keyboard shortcut.

async function toggleReader(tabId) {
  try {
    await chrome.scripting.insertCSS({
      target: { tabId },
      files: ["reader.css"]
    });
    await chrome.scripting.executeScript({
      target: { tabId },
      files: ["readability.js", "content.js"]
    });
  } catch (err) {
    console.error("Reader View: could not run on this page.", err);
  }
}

chrome.action.onClicked.addListener((tab) => {
  if (tab.id != null) toggleReader(tab.id);
});

chrome.commands.onCommand.addListener((command, tab) => {
  if (command === "toggle-reader" && tab?.id != null) toggleReader(tab.id);
});
