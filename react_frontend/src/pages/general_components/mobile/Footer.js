import './Footer.css';

const current_year = new Date().getFullYear();

function Footer() {
    return (
        <div className="row gibbon_footer">
            <div className="col-12 gibbon_footer_text">
                <span>Copyright © {current_year} EduGorilla Community Pvt. Ltd.</span> <br />
                <a href="https://gibbon.edugorilla.com/school" className="gibbon_footer_text">Gibbon for School </a>|
                <a href="https://gibbon.edugorilla.com/coaching" className="gibbon_footer_text"> Gibbon for Institute</a>
            </div>
        </div>
    )
}

export default Footer
