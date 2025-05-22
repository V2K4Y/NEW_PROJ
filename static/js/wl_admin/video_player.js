// After any modifications to this file, please ensure the revised version is shared with the Android team for inclusion as assets for offline video playback.
let VIDEO_PLAYER_INSTANCE = null;

function updateEgVideoPlayerHTML(api_response_data, encoded_video_or_lecture_name='', called_from_android_web_view=false, allow_download_live_class=false) {
    let src_html = '';
    if ('multi_temp_links_ds' in api_response_data) {
        api_response_data.multi_temp_links_ds.forEach(function (link_ds) {
            // The type video/mp4 is hardcoded here since as per our architecture, we will always have the multi-quality videos in mp4 format.
            src_html += `<source src="${link_ds[1]}" type="video/mp4" size="${link_ds[0]}"/>`;
        });
    } else {
        src_html = `<source src="${api_response_data.temp_link}" type="video/${api_response_data.container_format}" />`;
    }
    if (called_from_android_web_view) {
        let default_video_quality = 240;
        let html;
        if (cookie_for_iPhone === '1') {
            if ('multi_temp_links_ds' in api_response_data) {
                // If multi-quality is available for videos then 2nd highest quality will be used
                if (api_response_data.multi_temp_links_ds.length > 1) {
                    default_video_quality = api_response_data.multi_temp_links_ds[api_response_data.multi_temp_links_ds.length - 2][0];
                } else {
                    default_video_quality = api_response_data.multi_temp_links_ds[0][0];
                }
            } else if (api_response_data.container_format === 'webm') {
                // Send the event to react if video format is 'webm' as iOS doesn't support 'webm' video format
                let msg_parent_1 = {
                    'if_action': 'webm_video_format'
                }
                parent.postMessage(msg_parent_1, "*");
                let msg_parent_2 = {
                    'if_action': 'close_video_player'
                }
                parent.postMessage(msg_parent_2, "*");
                return;
            }
            // We are opening the video directly in iphone native video player (and not showing the JS player), so it will autoplay the video.
    
            html = `
                <div id="issuemsg"></div>
                <div class="video-wrapper" style="position: relative;">
                    <video autoplay>${src_html}</video>
                    <div id="custom-buffering-loader" class="buffering-overlay">
                        <div class="spinner"></div>
                    </div>
                </div>
                `;
            
        } else {
            html = `
            <div id="issuemsg"></div>
            <div class="video-wrapper" style="position: relative;">
                <video>${src_html}</video>
                <div id="custom-buffering-loader" class="buffering-overlay">
                    <div class="spinner"></div>
                </div>
            </div>`;
        }
        const style = document.createElement('style');
        style.textContent = `
        .buffering-overlay {
            position: absolute;top: 0; left: 0;width:100%;
            height: 100%;background: rgba(0, 0, 0, 0.4);
            display: none;justify-content: center;align-items: center;
            z-index: 5;pointer-events: none;
        }
        .spinner {
            width: 40px;height: 40px;
            border: 4px solid #ccc;
            border-top: 4px solid #00b3ff;
            border-radius: 50%;
            animation: spin 1s linear infinite;
        }
        @keyframes spin {
            to { transform: rotate(360deg); }
        }
        #issuemsg{
            margin-bottom:0px;
            padding:2px;
            position:fixed;
            z-index:2;
            font-size:0.7em;
            width:100vw;
        }
        `;
        document.head.appendChild(style);
        setTimeout(function () {
            //using higher index z-index:10 to place the img on the top of plyr and video.
            let html_div = document.createElement("div");
            let logo_html = '';
            html_div.className = "container-fluid fixed-top";
            html_div.style = ''
            if (showBackdropOnEgVideoPlayer()) {
                logo_html = `
                    <div class="col-4 col-md-3 col-lg-2" style="text-align: start; margin-right: auto; max-height:7vh;">
                        <img src="${api_response_data.logo_url}" id="video_player_logo_img" class="img-fluid col-6 min-vh-10" alt="logo_img" style="height:100%; object-fit:contain;"/>
                    </div>;`
            }
            // Android team gave back arrow support only in video courses, and not in live classes. Until they fix it at their end, we are rolling out a solution ourselves so that its immediately available to all students.
            const optional_back_arrow_display = checkAndroidiOSBackArrowFunctionDefined() ? '' : 'display: none;';
            html_div.innerHTML = `
                <div class="row">
                    <button onclick="closeEgVideoPlayer()" style="${optional_back_arrow_display} margin: 5px; background-color: transparent; border:transparent;"><svg fill="#ffffff" height="20px" width="20px" version="1.1" id="Layer_1" xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 492 492" xml:space="preserve" stroke="#ffffff"><g id="SVGRepo_bgCarrier" stroke-width="0"></g><g id="SVGRepo_tracerCarrier" stroke-linecap="round" stroke-linejoin="round"></g><g id="SVGRepo_iconCarrier"> <g> <g> <path d="M464.344,207.418l0.768,0.168H135.888l103.496-103.724c5.068-5.064,7.848-11.924,7.848-19.124 c0-7.2-2.78-14.012-7.848-19.088L223.28,49.538c-5.064-5.064-11.812-7.864-19.008-7.864c-7.2,0-13.952,2.78-19.016,7.844 L7.844,226.914C2.76,231.998-0.02,238.77,0,245.974c-0.02,7.244,2.76,14.02,7.844,19.096l177.412,177.412 c5.064,5.06,11.812,7.844,19.016,7.844c7.196,0,13.944-2.788,19.008-7.844l16.104-16.112c5.068-5.056,7.848-11.808,7.848-19.008 c0-7.196-2.78-13.592-7.848-18.652L134.72,284.406h329.992c14.828,0,27.288-12.78,27.288-27.6v-22.788 C492,219.198,479.172,207.418,464.344,207.418z"></path> </g> </g> </g></svg></button>
                    ${logo_html}
                </div>`;
            document.getElementsByClassName('plyr__video-wrapper')[0].appendChild(html_div);
            backward_button = document.createElement("div");
            backward_button.id = "backward_button";
            backward_button.style = "position: absolute; top: 47%; left: 17%; z-index:10; display:none;"
            backward_button.innerHTML = `
                <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" stroke-width="2.5" stroke="#00b3ff" fill="none" class="duration-300 transform transition-all" style="width: 50px; height: 50px;"><path stroke-linecap="round" d="M9.57 15.41l2.6 8.64 8.64-2.61M26.93 41.41V23a.09.09 0 00-.16-.07s-2.58 3.69-4.17 4.78"></path><rect x="32.19" y="22.52" width="11.41" height="18.89" rx="5.7"></rect><path d="M12.14 23.94a21.91 21.91 0 11-.91 13.25" stroke-linecap="round"></path></svg>`;
            document.getElementsByClassName('plyr__video-wrapper')[0].appendChild(backward_button);
            let forward_button = document.createElement("div");
            forward_button.id = "forward_button";
            forward_button.style = "position: absolute; top: 47%; right: 20%; z-index:10; display:none;"
            forward_button.innerHTML = `
                <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" stroke-width="2.5" stroke="#00b3ff" fill="none" class="duration-300 transform transition-all" style="width: 50px; height: 50px;"><path d="M23.93 41.41V23a.09.09 0 00-.16-.07s-2.58 3.69-4.17 4.78" stroke-linecap="round"></path><rect x="29.19" y="22.52" width="11.41" height="18.89" rx="5.7"></rect><path stroke-linecap="round" d="M54.43 15.41l-2.6 8.64-8.64-2.61M51.86 23.94a21.91 21.91 0 10.91 13.25"></path></svg>`;
            document.getElementsByClassName('plyr__video-wrapper')[0].appendChild(forward_button);
            let logo_src_extension = document.getElementById('video_player_logo_img').src.split('.').slice(-1)[0];
        }, 100);
        document.getElementById('video_container').innerHTML = html;
        player = new Plyr(document.getElementsByTagName("video")[0], {
            'duration': api_response_data.duration_seconds,
            /*
            We have explicitly removed 2 controls: "fullscreen" and "pip" for below reasons:
                • "fullscreen" has been removed because now we are explicitly setting the height of the container such that it
                    will look like video is already in full screen. This was required because the defualt height of the container
                    was getting more than the height of the screen and wouldn't look good until user switched to the full-screen mode.

                • "pip" is also removed because it wouldn't make sense when opened in android web-view.
            */
            'fullscreen': false,    // When implementing double tap to seek backward/forward, this property is added to prevent the default behavior of Plyr library which enters and exits full screen mode on double click.
            'controls': ['play-large', 'play', 'progress', 'current-time', 'mute', 'volume', 'captions', 'settings', 'airplay'],
            'quality': {default: default_video_quality}
        });
        player.on('ready', event => {
            // Explicitly set the height of the container to full screen to improve WebView opening experience in Android.
            // The default library behaviour set the height larger than the size of the screen.
            document.getElementsByClassName("plyr__video-wrapper")[0].style.height = `${window.innerHeight}px`;
            if (api_response_data.start_time !== 0) {
                player.forward(api_response_data.start_time);
            }
            if (cookie_for_iPhone === '2') {
                // Autoplay of video behaviour is an issue in mWeb compared to iOS because there we can over-ride the security.
                // Therefore to prevent loader of React getting stuck, we send an event that video is playing to hide the React loader.
                let msg_parent = {
                    'if_action': 'video_playing'
                }
                parent.postMessage(msg_parent, "*");
            }
        });
        if (cookie_for_iPhone === '2') {
            // Below change is important for mWeb cases because the fullscreen experience is created manually by us for mWeb.
            // In non-mWeb cases, e.g. Android, the dimension change will be taken care by WebView and for iOS the native player takes up.
            // Hence for mWeb case, we need to reset the height ourselves after orientation change.
            screen.orientation.addEventListener("change", (event) => {
                document.getElementsByClassName("plyr__video-wrapper")[0].style.height = `${window.innerHeight}px`;
            });
        }
        player.on('seeked', event => {
            // Hide buttons again after seeking is done.
            document.getElementById('backward_button').style.display = "none";
            document.getElementById('forward_button').style.display = "none";
        });
        
        let last_currentTime = 0; // Save the video's position during buffering
        let networkHandled = false; // Tracks whether offline has been handled
        //Save the last position when the video starts buffering
        player.on('waiting', () => {
            last_currentTime = player.currentTime;
            console.log("Saved playback time:", last_currentTime);
        });
        function showBufferingLoader() {
            document.getElementById('custom-buffering-loader')?.style.setProperty('display', 'flex');
        }
        function hideBufferingLoader() {
            document.getElementById('custom-buffering-loader')?.style.setProperty('display', 'none');
        }

        // Attach for player
        player?.on?.('waiting', showBufferingLoader);
        player?.on?.('canplay', hideBufferingLoader);
        player?.on?.('playing', hideBufferingLoader);
        const playButton = document.querySelector('.plyr__control--overlaid');
        // When the user goes offline
        window.addEventListener('offline', () => {
            playButton.style.display = 'none';
            if (networkHandled) return; // Avoid showing the message multiple times
            networkHandled = true;
            // Show red warning message
            const issueMsg = document.getElementById("issuemsg");
            issueMsg.innerHTML = "You're offline. Please check your internet connection.";
            // Remove 'alert-success' class
            issueMsg.classList.remove("alert-success");
            // Add 'alert', 'alert-danger', and 'text-center' classes
            issueMsg.classList.add("alert", "alert-danger", "text-center");
            issueMsg.style.display = "block";
            
        });
        // When the user comes back online
        window.addEventListener('online', () => {
            document.getElementById('custom-buffering-loader')?.style.setProperty('display', 'none');
            
            if (!networkHandled) return; // Only resume if the user had gone offline before
            networkHandled = false;
            const issueMsg = document.getElementById("issuemsg");
            issueMsg.innerHTML = "✅ You're back online — syncing resumed.";
            issueMsg.classList.remove("alert-danger");
            issueMsg.classList.add("alert", "alert-success", "text-center");
            //  Get the video element from player instance or fallback
            const videoElem = player?.elements?.video || document.querySelector('video');
            if (videoElem) {
            // Reload the video and go back to where it left off
                playButton.style.display = 'block';
                videoElem.load();
                videoElem.currentTime = last_currentTime || 0;
            // Play the video when it's ready
                videoElem.oncanplay = () => {
                videoElem.play().catch(err => {
                console.error("Video play failed:", err);
            });
            videoElem.oncanplay = null; // Clean up the event listener
        };
        }
            setTimeout(() => {
                issueMsg.style.display = "none";
            }, 3000);
        });
        if (cookie_for_iPhone !== null) {
            player.on('playing', event => {
                // If the video player is ready then msg sent to disable the loader
                let msg_parent = {
                    'if_action': 'video_playing'
                }
                parent.postMessage(msg_parent, "*");
            });
            // As we don't show JS player in iphone, so we are using this event to call the closeEgVideoPlayer().
            // This event will trigger when user exits from video which is opened in fullscreen in iphone.
            document.getElementsByTagName("video")[0].addEventListener("webkitendfullscreen", function () {
                closeEgVideoPlayer();
            }, false);
        }
        let video_element = document.getElementsByClassName('plyr__video-wrapper')[0];
        video_element.addEventListener('dblclick', event => {
            // Calculate the position of the double click relative to the player element
            const bounding_client_rect = video_element.getBoundingClientRect();
            const x_coordinates = event.clientX - bounding_client_rect.left;
            // Seek 10 seconds forward if the double click was on the right half of the player, otherwise seek 10 seconds backward
            if (x_coordinates > bounding_client_rect.width / 2) {
                // Seek 10 seconds forward and show forward button.
                player.forward(seek_time);
                document.getElementById('forward_button').style.display = "block";
            } else {
                // Seek 10 seconds backward and show backward button.
                player.rewind(seek_time);
                document.getElementById('backward_button').style.display = "block";
            }
        });
    } else {    
        let lecture_name = decodeStringToObject(encoded_video_or_lecture_name);
        let html = `
                <div class="video-wrapper" style="position: relative;">
                 <video>${src_html}</video>
                <div id="custom-buffering-loader" class="buffering-overlay">
                 <div class="spinner"></div>
                </div>
                </div>`;
        if (showBackdropOnEgVideoPlayer()) {
            setTimeout(() => {
                let video_player_logo_img = $('.navbar-brand-full').prop("src");
                //using higher index z-index:10 to place the img on the top of plyr and video.
                let html = `
                    <div class="container mw-100 pt-3" style="z-index:10; position: absolute;">
                        <div class="row">
                            <div class="col-4 col-md-3 col-lg-2" style="text-align: start; margin-right: auto; max-height: 7vh;">
                                <img src="${video_player_logo_img}" id="video_player_logo_img" class="img-fluid" alt="logo_img" style="height: 100%; object-fit: contain;"/>
                            </div>
                        </div>
                    </div>`;
                $('.plyr__video-wrapper').after(html);
            }, 100);
        }
        $("#video_player_modal .modal-body").html(html);
        let controls = ['play-large', 'play', 'progress', 'current-time', 'mute', 'volume', 'captions', 'settings', 'airplay', 'fullscreen'];
        if (allow_download_live_class) {
            // Show download button to download live class recording
            controls.push('download');
        }
        VIDEO_PLAYER_INSTANCE = new Plyr($("#video_player_modal .modal-body video")[0], {
            'title': lecture_name,
            'duration': api_response_data.duration_seconds,
            'controls': controls,
            'quality': { default: 360 }
        });
        // If its being opened in mobile view ("xs" and "sm"), then enable video in full screen because the modal doesn't scales properly in mobile view
        // Also it makes more sense to open video in full screen mobile view compared to desktop view
        if (SCREEN_WIDTH <= 768) {
            // We need to explicitly make the modal width 100% otherwise full-screen doesn't occupies the full-width inside Android WebView
            $("#video_player_modal .modal-dialog").css("max-width", "100%");
            // Trigger full-screen by default
            VIDEO_PLAYER_INSTANCE.fullscreen.enter();
            // Add event listener on "VIDEO_PLAYER_INSTANCE" to also hide the modal when exiting full screen
            VIDEO_PLAYER_INSTANCE.on("exitfullscreen", function () {
                VIDEO_PLAYER_INSTANCE.destroy();
                $('#video_player_modal .modal-body, .modal-header').html("");
                $('#video_player_modal').modal("hide");
            });
        } else {
            // For desktop view, we open the video first in modal and then user can choose to go full screen, which is an optimal experience given the large screen size.
            // Adding a 60% width to modal allows proper sizing of the modal. It was arrived after experimenting with Plyr JS as well.
            $("#video_player_modal .modal-dialog").css("max-width", "60%");
        }
         $("#video_container").append(`<div id="issuemsg" ></div>`);
        VIDEO_PLAYER_INSTANCE.on('ready', event => {
            $('.plyr__video-wrapper').css('height', '60vh');    // Limiting height of the player to gracefully handle vertical videos with black bars on either sides
        });
        VIDEO_PLAYER_INSTANCE.on('enterfullscreen', e => $('.plyr__video-wrapper').css('height', '100vh')); // Give entire height when entering fullscreen
        VIDEO_PLAYER_INSTANCE.on('exitfullscreen', e => $('.plyr__video-wrapper').css('height', '60vh'));   // Limiting height of the player to gracefully handle vertical videos with black bars on either sides
        $("#video_player_modal .modal-title").html(lecture_name);
        $('#video_player_modal').modal("show");
        $('#modal_existing_video_in_selected_course').modal('hide');
        $('#modal_existing_classes_in_selected_course').modal('hide');
        $('#calendar_view_class_details_modal').modal('hide');
        if (allow_download_live_class) {
            // To allow download live class recording for wl admin
            VIDEO_PLAYER_INSTANCE.download = api_response_data.temp_link;
        }
        function showBufferingLoader() {
            document.getElementById('custom-buffering-loader')?.style.setProperty('display', 'flex');
        }
        function hideBufferingLoader() {
            document.getElementById('custom-buffering-loader')?.style.setProperty('display', 'none');
        }
        let last_currentTime = 0; // Save the video's position during buffering
        let networkHandled = false; // Tracks whether offline has been handled
        //Save the last position when the video starts buffering
        VIDEO_PLAYER_INSTANCE.on('waiting', () => {
        last_currentTime = VIDEO_PLAYER_INSTANCE.currentTime;
        });
        VIDEO_PLAYER_INSTANCE?.on?.('waiting', showBufferingLoader);
        VIDEO_PLAYER_INSTANCE?.on?.('canplay', hideBufferingLoader);
        VIDEO_PLAYER_INSTANCE?.on?.('playing', hideBufferingLoader);
        // When the user goes offline
        const playButton = document.querySelector('.plyr__control--overlaid');
        window.addEventListener('offline', () => {
            if (networkHandled) return; // Avoid showing the message multiple times
            networkHandled = true;
            playButton.style.display = 'none';
        // Show red warning message
            $("#issuemsg").html(`You're offline. Please check your internet connection.`).removeClass("alert-success").addClass("alert alert-danger text-center").css({ "margin-bottom": "0px", "padding": "2px" })
            .show();    
        });
        // ✅ When the user comes back online
        window.addEventListener('online', () => {
            playButton.style.display = 'none';
            if (!networkHandled) return; // Only resume if the user had gone offline before
            networkHandled = false;
            $("#issuemsg").html(`✅ You're back online — syncing resumed.`).removeClass("alert-danger")
            .addClass("alert alert-success text-center")
            .css({ "margin-bottom": "0px", "padding": "2px" })
            .show();
         //Get the video element from player instance or fallback
            const videoElem = VIDEO_PLAYER_INSTANCE?.elements?.video || document.querySelector('video');
            if (videoElem) {
            // Reload the video and go back to where it left off
                videoElem.load();
                videoElem.currentTime = last_currentTime || 0;
            // Play the video when it's ready
                videoElem.oncanplay = () => {
                videoElem.play().catch(err => {
                console.error("Video play failed:", err);
                });
                videoElem.oncanplay = null; // Clean up the event listener
                };
            }

            setTimeout(() => {
            $("#issuemsg").fadeOut(); //Hide the message after 3 seconds
            }, 3000);
    });
    }
}
function closeEgVideoPlayer() {
    // This function is called only for Android and iPhone. Hence when its not iPhone we assume that it will be for Android only.
    if (cookie_for_iPhone !== null) {
        const player_time = getVideoPlayTimeForLaterResume();
        // Destroy player instance when the close button is clicked.
        player.destroy();
        let msg_parent = {
            'if_action': 'close_video_player',
            'if_data': player_time
        }
        parent.postMessage(msg_parent, "*");
    } else {
        // Calling Android function to close the video webview from here.    
        Android.closeVideoWebview();
    }
}

function round2DecimalPlaces(value) {
    return Number(Math.round(value + 'e2') + 'e-2');
}

function getVideoPlayTimeForLaterResume() {
    // This function relevant for Android only at the moment, and serves as returning the current playtime of the video.
    if(round2DecimalPlaces(player.currentTime) === 0) {
        return -1;
    }
    if (player.duration - player.currentTime > 4) {
        // When more then 4 seconds are left for video to end, only then we consider that its worth it to resume the video. 
        return round2DecimalPlaces(player.currentTime);
    } else {
        return 0;
    }
}

function showBackdropOnEgVideoPlayer() {
    let blacklisted_domains_for_backdrop = [    // Contains list domains that would prefer not to show their backdrop logo on video player
        'online.delhicareergroup.com'
    ];

    if (blacklisted_domains_for_backdrop.includes(location.hostname)) {
        // Return false if the current domain is included in the blacklist
        return false;
    }
    return true;
}