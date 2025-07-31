if (document.cookie.includes("pextn=1") || (navigator.userAgent.includes("Android") && window.Android)) {
  const TOOGLE_BTN = document.querySelector('.chatbot-toggler');
  const CLOSE_BTN = document.querySelector('.chatbot header .close-btn');
  const CHAT_BOX = document.querySelector('.chatbox');
  const TEXT_AREA = document.querySelector('textarea');
  const SEND_BTN = document.getElementById('send-btn');
  const IMAGE_INPUT = document.getElementById('imageInput');
  const IMAGE_PREVIEW = document.getElementById('imagePreview');
  const IMAGE_PREVIEW_CONTAINER = document.getElementById('imagePreviewContainer');
  const REMOVE_IMAGE_BTN = document.getElementById('removeImageBtn');
  let PREVIOUS_MESSAGE_ID = null;
  let API_KEY, IS_TEXT_PROCESSING = false;
  let IMAGE_BASE_64 = null;
  
  window.onload = initApi;
  TOOGLE_BTN.addEventListener('click', () => document.body.classList.toggle('show-chatbot'));
  CLOSE_BTN.addEventListener('click', () => document.body.classList.remove('show-chatbot'));

  function decryptAES(encryptedBase64) {
    let key = CryptoJS.enc.Utf8.parse("shamanprevails25");
    let decrypted = CryptoJS.AES.decrypt(
      { ciphertext: CryptoJS.enc.Base64.parse(encryptedBase64) },
      key,
      {
        mode: CryptoJS.mode.ECB,
        padding: CryptoJS.pad.Pkcs7
      }
    );
    return decrypted.toString(CryptoJS.enc.Utf8);
  }

  function initApi() {
    const key = JSON.parse(localStorage.getItem('client_features_status') || '{}');
    API_KEY = decryptAES(key['ft_allow_chatgpt']);
    if (!API_KEY || API_KEY == 1 || !document.cookie.includes('eg_user=')) return $("#chatgpt_section").remove();
    $("#chatgpt_section").show();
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
  async function sendMessageToChatGPT(message) {
    if (IS_TEXT_PROCESSING) return;
    IS_TEXT_PROCESSING = true;
    const loading_li = showLoadingMessage();

    try {
      const res = await fetch('https://api.openai.com/v1/responses', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${API_KEY}`
        },
        body: JSON.stringify({ model: 'gpt-4.1-nano', input: message, previous_response_id: PREVIOUS_MESSAGE_ID }),
      });

      const data = await res.json();
      const raw_markdown = data.output?.[0]?.content[0].text || 'No response';
      PREVIOUS_MESSAGE_ID = data.id
      // Step 1: Escape math expressions temporarily
      const math_list = [];
      const safe_markdown = raw_markdown.replace(/\\\[([\s\S]+?)\\\]|\\\((.+?)\\\)/g, (match) => {
        const id = `@@MATH${math_list.length}@@`;
        math_list.push(match);
        return id;
      });

      // Step 2: Convert to HTML with marked
      let html = marked.parse(safe_markdown);

      // Step 3: Restore math expressions
      math_list.forEach((math, i) => {
        html = html.replace(`@@MATH${i}@@`, math);
      });

      // Step 4: Use appendMessage to render HTML
      appendMessage(html, 'incoming');

      // Step 5: Math render on the last <li>
      const last_message = CHAT_BOX.lastElementChild;
      renderMathInElement(last_message, {
        delimiters: [
          { left: "$$", right: "$$", display: true },
          { left: "$", right: "$", display: false },
          { left: "\\(", right: "\\)", display: false },
          { left: "\\[", right: "\\]", display: true }
        ],
        throwOnError: false
      });

      // Remove loading indicator
      loading_li.remove();
    } catch (e) {
      loading_li.innerHTML = `<p style="color:red">Error: ${e.message}</p>`;
    } finally {
      IS_TEXT_PROCESSING = false;
    }
  }


  // On Send Button Click
  SEND_BTN.addEventListener('click', () => {
    const msg = TEXT_AREA.value.trim();
    if (!msg.length > 0 && !IMAGE_BASE_64) return;

    TEXT_AREA.value = '';
    if (IMAGE_BASE_64) {
      const img_element = document.createElement("li");
      img_element.className = "chat outgoing";
      img_element.innerHTML = `<img src="data:image/jpeg;base64,${IMAGE_BASE_64}" style="max-width:100%; border-radius: 8px;" />`;
      CHAT_BOX.appendChild(img_element);
    }

    if (msg.length > 0) appendMessage(msg, 'outgoing');

    const message = [
      {
        role: 'system',
        content: 'You are a helpful assistant for students. Prioritize academic questions related to subjects, exams, and study help.'
      },
      {
        role: "user",
        content: []
      }
    ];

    if (msg.length > 0) message[1].content.push({ type: "input_text", text: msg });
    if (IMAGE_BASE_64) message[1].content.push({
      type: "input_image",
      image_url: `data:image/jpeg;base64,${IMAGE_BASE_64}`
    });

    sendMessageToChatGPT(message);

    IMAGE_BASE_64 = null;
    IMAGE_INPUT.value = '';
    IMAGE_PREVIEW_CONTAINER.style.display = "none";
  });

  TEXT_AREA.addEventListener('keydown', e => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      SEND_BTN.click();
    }
  });

  // Image Upload Handling
  IMAGE_INPUT.addEventListener("change", () => {
    const file = IMAGE_INPUT.files[0];
    if (!file || !file.type.startsWith("image/")) return alert("Invalid image selected.");

    const reader = new FileReader();
    reader.onload = () => {
      IMAGE_BASE_64 = reader.result.split(',')[1];
      IMAGE_PREVIEW.src = reader.result;
      IMAGE_PREVIEW_CONTAINER.style.display = "block";
    };
    reader.readAsDataURL(file);
  });
  REMOVE_IMAGE_BTN.addEventListener("click", () => {
    IMAGE_BASE_64 = null;
    IMAGE_INPUT.value = '';
    IMAGE_PREVIEW_CONTAINER.style.display = "none";
  });
} else {
  $("#chatgpt_section").remove();
}