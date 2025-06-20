if (document.cookie.includes("pextn=1") || (navigator.userAgent.includes("Android") && window.Android)) {
  const TOOGLE_BTN = document.querySelector('.chatbot-toggler');
  const CLOSE_BTN = document.querySelector('.chatbot header .close-btn');
  const CHAT_BOX = document.querySelector('.chatbox');
  const TEXT_AREA = document.querySelector('textarea');
  const SEND_BTN = document.getElementById('send-btn');
  const IMAGE_INPUT = document.getElementById('imageInput');
  let API_KEY, lastdata, isImageProcessing = false, isTextProcessing = false;

  initApi();

  // Toggle Chatbot
  TOOGLE_BTN.addEventListener('click', () => document.body.classList.toggle('show-chatbot'));
  CLOSE_BTN.addEventListener('click', () => document.body.classList.remove('show-chatbot'));

  function decryptAES(encryptedBase64) {
    var key = CryptoJS.enc.Utf8.parse("shamanprevails25");
    var decrypted = CryptoJS.AES.decrypt(
        { ciphertext: CryptoJS.enc.Base64.parse(encryptedBase64) },
        key,
        {
            mode: CryptoJS.mode.ECB,
            padding: CryptoJS.pad.Pkcs7
        }
    );
    return decrypted.toString(CryptoJS.enc.Utf8);
  }

  // Initialize API Key
  function initApi() {
    $.getJSON("/api/v1/generic_handler?action=get_chatgpt_key", res => {
      if (res.status) {
        const key = res.result.data;
        if (!key || key == 1) return $("#chatgpt_section").remove();
        API_KEY = decryptAES(key);
        $("#chatgpt_section").show();
      }
    });
  }
  // Append Message to CHAT_BOX
  function appendMessage(text, type, isHTML = true) {
    const li = document.createElement('li');
    li.className = 'chat';
    li.style = `display:flex; margin:12px 0; align-items:flex-end; flex-direction:${type === 'incoming' ? 'row' : 'row-reverse'}`;
    const bubble = document.createElement('div');
    bubble.style = `padding:10px 14px; max-width:99%; font-size:14px; border-radius:12px; line-height:1.4; word-break:break-word; background:${type === 'incoming' ? '#f1f1f1' : '#c62828'}; color:${type === 'incoming' ? '#000' : '#fff'}; border-radius:${type === 'incoming' ? '12px 12px 12px 0' : '12px 12px 0 12px'}`;
    isHTML ? bubble.innerHTML = text : bubble.textContent = text;
    li.appendChild(bubble);
    CHAT_BOX.appendChild(li);
    CHAT_BOX.scrollTop = CHAT_BOX.scrollHeight;
  }

  // Show Loading Message
  function showLoadingMessage(msg = "Waiting for response...") {
    const li = document.createElement('li');
    li.className = 'chat incoming';
    li.innerHTML = `<p>${msg}</p>`;
    CHAT_BOX.appendChild(li);
    CHAT_BOX.scrollTop = CHAT_BOX.scrollHeight;
    return li;
  }

  // Send Text to ChatGPT
  async function sendMessageToChatGPT(messages) {
    if (isTextProcessing) return;
    isTextProcessing = true;
    const loadingLi = showLoadingMessage();

    try {
      const res = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${API_KEY}` },
        body: JSON.stringify({ model: 'gpt-4.1-nano', messages, max_tokens: 500 }),
      });

      const data = await res.json();
      lastdata = data;
      const reply = data.choices?.[0]?.message?.content.replace(/```html|```/g, '') || 'No response';
      loadingLi.remove();
      appendMessage(reply, 'incoming');
    } catch (e) {
      loadingLi.querySelector("p").textContent = 'Error: ' + e.message;
    } finally {
      isTextProcessing = false;
    }
  }

  // On Send Button Click
  SEND_BTN.addEventListener('click', () => {
    const msg = TEXT_AREA.value.trim();
    if (!msg) return;
    TEXT_AREA.value = '';
    appendMessage(msg, 'outgoing');

    const systemPrompt = {
      role: 'system',
      content: 'You are a helpful assistant. Prioritize academic topics, but also assist with general programming questions, only code dont describe it. For anything else, reply: "Sorry, I can only help with academic questions."'
    
    };

    const messages = lastdata
      ? [systemPrompt,{ role: 'user', content: 'Please reply in multiple <p> each <p> ends 2 <br> dont use markedformat format' }, { role: 'assistant', content: lastdata.choices[0].message.content }, { role: 'user', content: msg }]
      : [systemPrompt,{ role: 'user', content: 'Please reply in multiple <p> each <p> ends 2 <br> dont use markedformat format' }, { role: 'user', content: msg }];

    sendMessageToChatGPT(messages);
  });

  // Optional: Submit on Enter (no Shift)
  TEXT_AREA.addEventListener('keydown', e => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      SEND_BTN.click();
    }
  });

  // Image Upload Handling
  IMAGE_INPUT.addEventListener("change", async () => {
    if (isImageProcessing) return alert("Please wait for the previous image to finish.");

    const file = IMAGE_INPUT.files[0];
    if (!file || !file.type.startsWith("image/")) return alert("Invalid image.");

    isImageProcessing = true;
    const reader = new FileReader();
    reader.onload = async () => {
      const base64 = reader.result.split(',')[1];
      const imgEl = document.createElement("li");
      imgEl.className = "chat outgoing";
      imgEl.innerHTML = `<img src="${reader.result}" style="max-width:200px; border-radius:8px" />`;
      CHAT_BOX.appendChild(imgEl);

      const loadingLi = showLoadingMessage("Analyzing image...");
      const message_ai = [
        {
          role: 'system',
          content: 'You are a helpful assistant. Prioritize academic topics, but also assist with general programming questions, only code dont describe it. For anything else, reply: "Sorry, I can only help with academic questions."'
        },
        { role: 'user', content: 'Please reply in multiple html p and add new line between two paragraph each line has br' },
        ...(lastdata ? [{ role: 'assistant', content: lastdata.choices[0].message.content }] : []),
        {
          role: 'user',
          content: [
            { type: 'text', text: 'Answer it if math, otherwise ignore.' },
            { type: 'image_url', image_url: { url: `data:image/png;base64,${base64}` } }
          ]
        }
      ];

      try {
        const res = await fetch("https://api.openai.com/v1/chat/completions", {
          method: "POST",
          headers: { "Content-Type": "application/json", Authorization: `Bearer ${API_KEY}` },
          body: JSON.stringify({ model: "gpt-4.1-nano", messages: message_ai, max_tokens: 800 })
        });

        const data = await res.json();
        lastdata = data;
        const reply = data.choices?.[0]?.message?.content.replace(/```html|```/g, '') || 'No response';
        loadingLi.querySelector("p").innerHTML = reply;
      } catch {
        loadingLi.querySelector("p").textContent = "Failed to analyze image.";
      } finally {
        isImageProcessing = false;
        IMAGE_INPUT.value = '';
        CHAT_BOX.scrollTop = CHAT_BOX.scrollHeight;
      }
    };
    reader.readAsDataURL(file);
  });
}
else {
  $("#chatgpt_section").remove();
}