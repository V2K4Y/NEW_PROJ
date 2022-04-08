import './Header.css';
import Whatsapp from '../../../assets/whatsapp_icon.png';
import Logo from '../../../assets/logo.png';

function Header() {

    let openInstitute = () => {
        window.open("https://gibbon.edugorilla.com/coaching");
    }
    let openSchool = () => {
        window.open("https://gibbon.edugorilla.com/school");
    }
    let openWhatsapp = () => {
        window.open("https://api.whatsapp.com/send/?phone=+91-7307069083");
    }

    return (
        <div className="row">
            <div className="col-12">
                <div className="row header">
                    <div className="col-7">
                        <img src={Logo} width="65%" height="auto" alt="logo" />
                    </div>
                    <div className="col-5" onClick={openWhatsapp}>
                        <div className="connect_2 row">
                            <div className="col-3">
                                <img src={Whatsapp} width="85%" height="auto" style={{ marginTop: "0.2em" }} alt="Connect" />
                            </div>
                            <div className="col-9">
                                <p className='top_content'>TALK TO EXPERTS</p>
                                <p className='lower_content'>(10 AM to 7 PM)</p>
                            </div>
                        </div>
                    </div>
                </div>
                <div className="btn-group toggle_button">
                    <button className="btn btn-sm dropdown-toggle header_dropdown" style={{}} type="button" data-bs-toggle="dropdown" aria-expanded="false" ></button>
                    <ul className="dropdown-menu">
                        <li onClick={openInstitute} className="toggle_option">Institute</li>
                        <li onClick={openSchool} className="toggle_option">school</li>
                    </ul>
                </div>
            </div>
        </div>
    )
}

export default Header
