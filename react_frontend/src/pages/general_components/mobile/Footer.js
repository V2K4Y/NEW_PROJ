import './Footer.css';

const current_year = new Date().getFullYear();

function Footer() {
    return (
        <div className="row gibbon_footer">
            <div className="col-12 gibbon_footer_text">
                <a href="/coaching?src=footer" className="gibbon_footer_text">Gibbon for Institute </a>|
                <a href="/school?src=footer" className="gibbon_footer_text"> Gibbon for School</a><br />
                <span>Copyright © {current_year} EduGorilla Community Pvt. Ltd.</span>
            </div>
        </div>
    )
}

export default Footer
