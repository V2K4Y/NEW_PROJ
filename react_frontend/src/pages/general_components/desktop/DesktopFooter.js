import './DesktopFooter.css'

const current_year = new Date().getFullYear();

function DesktopFooter() {

    return (
        <div className="desktop_main_container footer_col_1  row">
            <div className=" col-8">
                <p>Copyright ©{current_year} EduGorilla Community Pvt. Ltd.</p>
            </div>
            <div className="col-4" >
                <a href="/school?src=footer" className="footer_col_2">Gibbon for School | </a>
                <a href="/coaching?src=footer" className="footer_col_2"> Gibbon for Institute</a>
            </div>
        </div>
    )
}

export default DesktopFooter
