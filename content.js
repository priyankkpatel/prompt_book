// content.js
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === 'injectPrompt') {
    const text = request.text;
    const hostname = window.location.hostname;
    let success = false;
    let errorMsg = 'Input not found';

    try {
      if (hostname.includes('chatgpt.com')) {
        const input = document.querySelector('#prompt-textarea');
        if (input) {
          // React synthetic events need value setter
          const nativeInputValueSetter = Object.getOwnPropertyDescriptor(window.HTMLTextAreaElement.prototype, "value").set;
          if (nativeInputValueSetter) {
            nativeInputValueSetter.call(input, text);
            const ev = new Event('input', { bubbles: true });
            input.dispatchEvent(ev);
          } else {
            input.value = text;
          }
          input.focus();
          success = true;
        }
      } 
      else if (hostname.includes('claude.ai')) {
        const input = document.querySelector('.ProseMirror');
        if (input) {
          input.focus();
          document.execCommand('insertText', false, text);
          success = true;
        }
      } 
      else if (hostname.includes('gemini.google.com')) {
        const input = document.querySelector('.ql-editor');
        if (input) {
          input.focus();
          document.execCommand('insertText', false, text);
          success = true;
        }
      }
    } catch (e) {
      errorMsg = e.message;
    }

    if (success) {
      sendResponse({ success: true });
    } else {
      sendResponse({ success: false, error: errorMsg });
    }
  }
  return true; // Keep channel open for async
});
