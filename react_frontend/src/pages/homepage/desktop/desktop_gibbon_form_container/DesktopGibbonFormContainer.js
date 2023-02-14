import DesktopForm from '../../../general_components/desktop/DesktopForm';
import DesktopformImg from '../../../../assets/desktopform_img.png';
import './DesktopGibbonFormContainer.css';
import DesktopTrustedByV2 from '../../../general_components/desktop/DesktopTrustedByV2';
import DesktopLine from '../DesktopLine';

function DesktopGibbonFormContainer() {
    return (
        // id="get_started" is used here so that user can be directly directed to this section when #get_started appended to the url.
        <div id="get_started" className="row desktop_gibbon_form_container">
            <div className="col-12">
                <div className="desktop_gibbon_form_heading">
                    <span style={{ color: "#030303" }}>Let's</span> Get Online-Ready
                    <span style={{ color: "#030303" }}> in Just</span>  30 Minutes
                    
                </div>
                <div style={{ marginTop: '1%' }}>
                        <DesktopLine />
                    </div>
                <DesktopTrustedByV2 />
                <div className="row form_and_img_row_gibbon">
                    <div className="col-6">
                        <img src={DesktopformImg} loading="lazy" className="desktop_gibbon_form_img" alt='desktopform_img'/>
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
