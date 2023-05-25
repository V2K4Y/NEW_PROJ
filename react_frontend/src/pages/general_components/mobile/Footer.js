import './Footer.css';

const current_year = new Date().getFullYear();

function Footer() {
    return (
        <div className="row gibbon_footer">
            <div className="col-12 gibbon_footer_text">
                <a href="https://edugorilla.com/disclaimer/?src=footer" className="gibbon_footer_text">Disclaimer </a>|
                <a href="https://edugorilla.com/terms-and-conditions/?src=footer" className="gibbon_footer_text"> Terms and Conditions </a>|
                <a href="https://edugorilla.com/our-code-of-ethics/?src=footer" className="gibbon_footer_text"> Our Code of Ethics </a>|<br />
                <a href="https://edugorilla.com/privacy-policy-2/?src=footer" className="gibbon_footer_text"> Privacy Policy </a>|
                <a href="https://edugorilla.com/copyright-2/?src=footer" className="gibbon_footer_text"> Copyright </a>|
                <a href="https://edugorilla.com/return-refund-policy/?src=footer" className="gibbon_footer_text"> Return & Refund Policy </a>|
                <a href="https://gibbon.edugorilla.com/sitemap.xml?src=footer" className="gibbon_footer_text"> Sitemap </a><br />
                <div className='mt-2'>Copyright © {current_year} EduGorilla Community Pvt. Ltd.</div>
            </div>
        </div>
    )
}

export default Footer
