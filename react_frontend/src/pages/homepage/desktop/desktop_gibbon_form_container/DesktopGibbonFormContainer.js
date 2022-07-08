import DesktopForm from '../../../general_components/desktop/DesktopForm';
import DesktopformImg from '../../../../assets/desktopform_img.jpg';
import './DesktopGibbonFormContainer.css';


function DesktopGibbonFormContainer() {
    return (
        // id="get_started" is used here so that user can be directly directed to this section when #get_started appended to the url.
        <div id="get_started" className="row desktop_main_container desktop_gibbon_form_container">
            <div className="col-12">
                <div className="desktop_gibbon_form_heading">
                    <span style={{ color: "#030303" }}>Let's</span> Get Online-Ready 
                    <span style={{ color: "#030303" }}> in Just</span>  30 Minutes
                </div>
                <div className="row form_and_img_row_gibbon">
                    <div className="col-5">
                        <img src={DesktopformImg} loading="lazy" className="desktop_gibbon_form_img" alt='desktopform_img' />
                    </div>
                    <div className="col-6 gibbon_form">
                        <DesktopForm />
                    </div>
                </div>
            </div>
        </div>
    )
}

export default DesktopGibbonFormContainer
