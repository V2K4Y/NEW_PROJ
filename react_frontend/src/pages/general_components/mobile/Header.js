import './Header.css';
import { NavLink } from 'react-router-dom';

function importAll(r) {
    let images = {};
    r.keys().forEach((item) => { images[item.replace('./', '')] = r(item); });
    return images
}

const images = importAll(require.context('../../../assets', false, /\.(png|jpe?g|svg)$/));

function Header(props) {
    const color_onactive = {
        color: '#EF4129'
    };
    const color_defined = {
        color: '#8a8787'
    };
    let openWhatsapp = () => {
        window.open("https://wa.me/+918303174768");
    }
    return (
        <div className="row">
            <div className="col-12">
                <div className="row header">
                    <div className="col-7">
                        <img src={images[props.logo].default} width="50%" loading="lazy" height="auto" alt="logo" />
                    </div>
                    <div className="col-5" onClick={openWhatsapp}>
                        <div className="connect_2 row">
                            <div className="col-3">
                                <img src={images['icons8-whatsapp.svg'].default} loading="lazy" width="85%" height="auto" alt="Connect" />
                            </div>
                            <div className="col-9">
                                <div className='top_content'>TALK TO EXPERTS</div>
                                <div className='lower_content'>(10 AM to 7 PM)</div>
                            </div>
                        </div>
                    </div>
                </div>
                <div className="btn-group toggle_button">
                    <button className="btn btn-sm dropdown-toggle header_dropdown" type="button" data-bs-toggle="dropdown" aria-expanded="false" ></button>
                    <ul className="dropdown-menu">
                        <li className="toggle_option" style={window.location.pathname === '/' ? { display: 'none' } : {}}>
                            <NavLink to="/coaching" style={({ isActive }) =>
                                isActive ? color_onactive : color_defined
                            }>Institute</NavLink>
                        </li>
                        <li className="toggle_option" style={window.location.pathname === '/' ? { display: 'none' } : {}}>
                            <NavLink to="/school" style={({ isActive }) =>
                                isActive ? color_onactive : color_defined
                            }>School</NavLink>
                        </li>
                        <li className="toggle_option">
                            <NavLink style={({ isActive }) =>
                                isActive ? color_onactive : color_defined
                            } to="/blog">Blog</NavLink>
                        </li>
                    </ul>
                </div>
            </div>
        </div>
    )
}

Header.defaultProps = {
    logo: "logo_homepage.png"
}

export default Header
