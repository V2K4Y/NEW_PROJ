import './DesktopHeader.css'
import Whatsapp from '../../../assets/whatsapp_icon.png'
import Logo from '../../../assets/logo.png'

const path_name = window.location.pathname

function DesktopHeader() {

    let openWhatsapp = () => {
        window.open("https://api.whatsapp.com/send/?phone=+91-7307069083");
    }

    return (
        <div className="row  desktop_main_container desktop_header">
            <div className="col-10">
                <div className="row">
                    <div className="col-3">
                        <img src={Logo} width="50%" height="auto" className="desktop_gibbon_icon " alt="logo" />
                    </div>
                    <div className="option_col col-1" style={{display: path_name === '/coaching' ? 'none' : 'block' }}>
                        <a href="https://gibbon.edugorilla.com/coaching" style={{ color: path_name === '/coaching' ? '#EF4129' : '#5E5E5E'}} className="institue_active">Institute</a>
                    </div>
                    <div className="option_col col-1"style={{display: path_name === '/school' ? 'none' : 'block'}}>
                        <a href="https://gibbon.edugorilla.com/school" style={{ color: path_name === '/school' ? '#EF4129' : '#5E5E5E' }} className="school_active">School</a>
                    </div>
                    <div className="option_col col-1">
                        <a href="https://gibbon.edugorilla.com/blog" style={{ color:'#5E5E5E' }} className="school_active">Blog</a>
                    </div>
                </div>
            </div>
            <div className="col-2">
                <div className="desktop_connect row" onClick={openWhatsapp}>
                    <div className="col-2">
                        <img src={Whatsapp} alt="connect" className="desktop_whatsapp_icon" />
                    </div>
                    <div className="col-10">
                        <p className='desktop_top_content'>TALK TO EXPERTS</p>
                        <p className='desktop_lower_content'>(10 AM to 7 PM)</p>
                    </div>
                </div>
            </div>
        </div>
    )
}

export default DesktopHeader



