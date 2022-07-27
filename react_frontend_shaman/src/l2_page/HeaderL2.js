import { Component, createRef } from 'react';
import styles from './HeaderL2.module.css';
import { Navbar } from 'react-bootstrap';
import { RiArrowDownSLine } from 'react-icons/ri';
import Coi from '../course_of_interest/Coi';
import { GiHamburgerMenu } from 'react-icons/gi'

export class HeaderL2 extends Component {
    constructor(props) {
        super(props)
        this.coi_ref = createRef();
    }

    openSideBar = () => {
        alert("sidebar yet to be designed");
    }

    openCoiPage() {
        this.coi_ref.current.toggleModal();
    }

    render() {
        return (
            <div className="row">
                <div className="col-12">
                    <Navbar className={styles.l2_header}>
                        <Navbar.Brand>
                            <GiHamburgerMenu className={styles.hamburger_icon} onClick={() => this.openSideBar()}></GiHamburgerMenu>
                        </Navbar.Brand>
                        <div onClick={() => this.openCoiPage()} className={styles.l2_name}> {this.props.l2_name} <RiArrowDownSLine className={styles.down_arrow} ></RiArrowDownSLine> </div>
                    </Navbar>
                    <Coi ref={this.coi_ref}></Coi>
                </div>
            </div>
        )
    }
}

export default HeaderL2


