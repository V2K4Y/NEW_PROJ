import './DesktopFooter.css'

const current_year = new Date().getFullYear();

function DesktopFooter() {

    return (
        <div className="desktop_main_container footer_col_1 row">
            <div className="col-5">
                <p style={{marginBottom:'0', marginTop:'0'}}>Copyright © {current_year} EduGorilla Community Pvt. Ltd.</p>
            </div>
            <div className="col-7 d-block mt-auto mb-auto">
                <a href="https://edugorilla.com/disclaimer/?src=footer" className="footer_col_2">Disclaimer |</a>
                <a href="https://edugorilla.com/terms-and-conditions/?src=footer" className="footer_col_2"> Terms and Conditions |</a>
                <a href="https://edugorilla.com/our-code-of-ethics/?src=footer" className="footer_col_2"> Our Code of Ethics |</a>
                <a href="https://edugorilla.com/privacy-policy-2/?src=footer" className="footer_col_2"> Privacy Policy |</a>
                <a href="https://edugorilla.com/copyright-2/?src=footer" className="footer_col_2"> Copyright |</a>
                <a href="https://edugorilla.com/return-refund-policy/?src=footer" className="footer_col_2"> Return & Refund Policy |</a>
                <a href="https://gibbon.edugorilla.com/sitemap.xml?src=footer" className="footer_col_2"> Sitemap </a>
            </div>
        </div>
    )
}

export default DesktopFooter
