import React from 'react'
import './Footer.css'

const current_year = new Date().getFullYear();

function Footer() {
    return (
        <div className="gibbon_footer">
            <div className="gibbon_footer_text">
                Disclaimer | Terms and Conditions | Our Code of ethics | Privacy Policy | Copyright | Return Policy | Sitemap | Copyright ©{current_year} EduGorilla Community Pvt. Ltd.
            </div>
        </div>
    )
}
export default Footer
