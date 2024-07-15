 // This function update the "preview_container" to show the uploaded image
 function checkImageResolution(input_object, type, tag_name = null, callback) {
    // Create a new Image object
    let img = new Image();
    // Create a URL for the selected file
    let url = URL.createObjectURL(input_object.files[0]);
    img.onload = function() {
        // Check the dimensions of the image
        let width = img.width;
        let height = img.height;

        // Check if dimensions meet your requirements
        if (type === 'desktop') {
            if (width !== 1000 || height !== 500) {
                if (getCookie("pextn") !== null) {
                    // If opened in iPhone then will show the alert only as support for window's confirm function is yet not given in iOS
                    alert("The selected image does not meet the recommended dimensions (1000 x 500). It may not display correctly in the user interface.");
                    callback();
                    return;
                }
                if (confirm("The selected image does not meet the recommended dimensions (1000 x 500). It may not display correctly in the user interface.\n Proceed anyway?")) {
                    callback();
                } else {
                    if(tag_name) {
                        $(`[name="${tag_name}"]`).prev().find('input').val('');
                    } else {
                        $(`[name="${input_object.name}"]`).val('');
                    }
                };
            }
        } else {
            if (width !== 600 || height !== 300) {
                // If opened in iPhone then will show the alert only and return as support for window's confirm function is yet not given in iOS
                if (getCookie("pextn") !== null) {
                    alert("The selected image does not meet the recommended dimensions (600 x 300). It may not display correctly in the user interface.");
                    callback();
                    return;
                }
                if (confirm("The selected image does not meet the recommended dimensions (600 x 300). It may not display correctly in the user interface.\n Proceed anyway?")) {
                    callback();
                } else {
                    if(tag_name) {
                        $(`[name="${tag_name}"]`).prev().find('input').val('');
                    } else {
                        $(`[name="${input_object.name}"]`).val('');
                    }
                };
            }
        }
    };
    // Set the source of the image to the created URL
    img.src = url;
}