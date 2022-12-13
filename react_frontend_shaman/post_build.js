const fs = require('fs');
const fse = require('fs-extra');

const src_dir = `./build`;
const dest_dir = `./../static/react_frontend_shaman`;

// Delete "dest_dir" if it exists (helps removing garbage from "dest_dir" when static assets are changed in "src_dir" as it will not covered in "copySync")
fs.rm(dest_dir, { recursive: true, force: true }, () => {
    fse.copySync(src_dir, dest_dir, { overwrite: true }, function (err) {
        if (err) {
            console.error(err);
        } else {
            console.log("success!");
        }
    });
});