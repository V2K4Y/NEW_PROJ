if (document.cookie.includes("pextn=1") || (navigator.userAgent.includes("Android") && window.Android)) {
  const TOOGLE_BTN = document.querySelector('.chatbot-toggler');
  const CLOSE_BTN = document.querySelector('.chatbot header .close-btn');
  const CHAT_BOX = document.querySelector('.chatbox');
  const TEXT_AREA = document.querySelector('textarea');
  const SEND_BTN = document.getElementById('send-btn');
  const IMAGE_INPUT = document.getElementById('imageInput');
  let PREVIOUS_MESSAGE_ID = null
  let API_KEY, IS_IMAGE_PROCESSING = false, IS_TEXT_PROCESSING = false;
  initApi();

  // Toggle Chatbot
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

  // Initialize API Key
  function initApi() {
    const key = JSON.parse(localStorage.getItem('client_features_status') || '{}');
    API_KEY = decryptAES(key['ft_allow_chatgpt']);
    if (!API_KEY || API_KEY == 1) return $("#chatgpt_section").remove();
    $("#chatgpt_section").show();
  }
  $("#chatgpt_section").show();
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
      const safeMarkdown = raw_markdown.replace(/\\\[([\s\S]+?)\\\]|\\\((.+?)\\\)/g, (match) => {
        const id = `@@MATH${math_list.length}@@`;
        math_list.push(match);
        return id;
      });

      // Step 2: Convert to HTML with marked
      let html = marked.parse(safeMarkdown);

      // Step 3: Restore math expressions
      math_list.forEach((math, i) => {
        html = html.replace(`@@MATH${i}@@`, math);
      });

      // Step 4: Use appendMessage to render HTML
      appendMessage(html, 'incoming');

      // Step 5: Math render on the last <li>
      const lastMessage = CHAT_BOX.lastElementChild;
      renderMathInElement(lastMessage, {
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
    if (!msg) return;
    TEXT_AREA.value = '';
    appendMessage(msg, 'outgoing');
    message = [
      {
        role: 'system',
        content: 'You are a helpful assistant for students. Prioritize academic questions related to subjects, exams, and study help. You may also answer basic programming or current affairs questions, but only if they are useful for students.'
      }, {
        role: "user",
        content: msg,
      },
    ]
    sendMessageToChatGPT(message)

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
    if (IS_IMAGE_PROCESSING) return alert("Please wait for the previous image to finish.");

    const file = IMAGE_INPUT.files[0];
    if (!file || !file.type.startsWith("image/")) return alert("Invalid image selected.");

    IS_IMAGE_PROCESSING = true;
    const reader = new FileReader();

    reader.onload = async () => {
      const base64 = reader.result.split(',')[1];
      // Show the selected image
      const imgEl = document.createElement("li");
      imgEl.className = "chat outgoing";
      imgEl.innerHTML = `<img src="${reader.result}" />`;
      CHAT_BOX.appendChild(imgEl);

      const loading_li = showLoadingMessage("Analyzing image...");
      const loading_para = loading_li.querySelector("p");

      message = [
        {
          role: 'system',
          content: 'You are a helpful assistant for students. Prioritize academic questions related to subjects, exams, and study help. You may also answer basic programming or current affairs questions, but only if they are useful for students.'
        },
        {
          "role": "user",
          "content": [
            { "type": "input_text", "text": "what is in this image?" },
            {
              "type": "input_image",
              "image_url": `data:image/jpeg;base64,${base64}`
            }

          ]
        }
      ];

      try {
        const res = await fetch("https://api.openai.com/v1/responses", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${API_KEY}`
          },
          body: JSON.stringify({
            model: "gpt-4.1",
            input: message,
            previous_response_id: PREVIOUS_MESSAGE_ID
          })
        });

        const data = await res.json();
        PREVIOUS_MESSAGE_ID = data.id
        const raw_markdown = data.output?.[0]?.content[0].text || 'No response';
        // Step 1: Escape math expressions temporarily
        const math_list = [];
        const safeMarkdown = raw_markdown.replace(/\\\[([\s\S]+?)\\\]|\\\((.+?)\\\)/g, (match) => {
          const id = `@@MATH${math_list.length}@@`;
          math_list.push(match);
          return id;
        });

        // Step 2: Convert to HTML with marked
        let html = marked.parse(safeMarkdown);

        // Step 3: Restore math expressions
        math_list.forEach((math, i) => {
          html = html.replace(`@@MATH${i}@@`, math);
        });

        // Step 4: Render HTML
        loading_para.innerHTML = html;

        // Step 5: Render math with KaTeX
        renderMathInElement(loading_para, {
          delimiters: [
            { left: "$$", right: "$$", display: true },
            { left: "$", right: "$", display: false },
            { left: "\\(", right: "\\)", display: false },
            { left: "\\[", right: "\\]", display: true }
          ],
          throwOnError: false
        });

      } catch (err) {
        loading_para.textContent = "❌ Failed to analyze image.";
      } finally {
        IS_IMAGE_PROCESSING = false;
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