import React from 'react'
import './DesktopFooter.css'

const current_year = new Date().getFullYear();

function DesktopFooter() {
    
    return (
        <div className="footer_row ">
            <div className="desktop_main_container  row">
                <div className=" col-5">
                    Copyright ©{current_year} EduGorilla Community Pvt. Ltd.
                </div>
                <div className="col-7">
                    Disclaimer | Terms and Conditions | Our Code of ethics | Privacy Policy | Copyright | Return Policy | Sitemap
                </div>
            </div>
        </div>
    )
}

export default DesktopFooter