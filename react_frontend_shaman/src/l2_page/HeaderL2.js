import { Component, createRef } from 'react';
import styles from './HeaderL2.module.css';
import { RiArrowDownSLine } from 'react-icons/ri';
import Coi from '../course_of_interest/Coi';
import Sidebar from './l2_sidebar/L2Sidebar'

export class HeaderL2 extends Component {
    constructor(props) {
        super(props)
        this.coi_ref = createRef();
    }

    openCoiPage() {
        this.coi_ref.current.toggleModal();
    }

    render() {
        return (
            <div className="row">
                <div className="col-12">
                    <div className={styles.l2_header}>
                        <Sidebar pageWrapId={'page-wrap'} outerContainerId={'outer-container'} toggleLoginModal={this.props.toggleLoginModal} toggleL2Modal={this.props.toggleL2Modal} contact_no={this.props.contact_no} contact_email={this.props.contact_email} user_level={this.props.user_level} />
                        <div onClick={() => this.openCoiPage()} className={styles.l2_name}> {this.props.l2_name} <RiArrowDownSLine className={styles.down_arrow}></RiArrowDownSLine> </div>
                    </div>
                    <Coi ref={this.coi_ref} toggleL2Modal={this.props.toggleL2Modal} l2_id={this.props.l2_id}></Coi>
                </div>
            </div>
        )
    }
}

export default HeaderL2