from .global_user_base import GlobalUser_BaseHanndler
from .global_user_base import userLevel9
from tornado.web import escape, HTTPError
from tornado.web import escape


class LoginHandler(GlobalUser_BaseHanndler):
    async def post(self):
        username = self.get_body_argument('username')
        password = self.get_body_argument('password')
        hpassword = self.hash_password(password)
        async with self.settings['pool'].acquire() as connection:
            async with connection.transaction():
                if username.isdigit():
                    # Login using mobile number
                    q = "SELECT ID, user_name, access_level FROM eg_global_users WHERE user_phone=$1 AND user_pass=$2;"
                    res = await connection.fetchrow(q, username, hpassword)
                    self.settings['log'].info(
                        " ## DB_CALL: Verifying user with phone.")
                else:
                    # Login using email
                    q = "SELECT ID, user_name, access_level FROM eg_global_users WHERE LOWER(user_email)=$1 AND user_pass=$2;"
                    res = await connection.fetchrow(q, username.lower(), hpassword)
                    self.settings['log'].info(
                        " ## DB_CALL: Verifying user with mail.")
        if res:
            self.settings['log'].info(' >> Logged in')
            await self.set_current_user(res['id'], res['user_name'], res['access_level'])
            return self.write_api_response(1)
        else:
            self.settings['log'].info(' >> Incorrect credentials')
            return self.write_api_response("", False, "Incorrect credentials")


class Homepage(GlobalUser_BaseHanndler):
    @userLevel9
    async def get(self):
        async with self.settings['pool'].acquire() as connection:
            async with connection.transaction():
                q = "SELECT ID, domain FROM eg_whitelabel_clients;"
                clients = await connection.fetch(q)
                qp1 = ["x%s.sum AS sales_sum_%s" % (cl['id'], cl['id']) for cl in clients]
                qp2 = ["(SELECT COALESCE( SUM(amount) , 0 ) AS sum FROM eg_%s_payment_transactions) AS x%s" % (cl['id'], cl['id'])
                        for cl in clients]
                q = "SELECT %s FROM %s" % (','.join(qp1), ','.join(qp2))
                sales_dist = await connection.fetchrow(q)

                self.settings['log'].info(" ## DB_CALL: Gathering sales data")
        client_dist = [[cl['domain'], float(sales_dist['sales_sum_%s' % cl['id']])] for cl in clients]
        data = {'client_dist': client_dist}
        self.write_api_response(data)


class Clients(GlobalUser_BaseHanndler):
    @userLevel9
    async def get(self):
        if self.get_argument('all_clients', None) is not None:
            async with self.settings['pool'].acquire() as connection:
                async with connection.transaction():
                    q = "SELECT * FROM eg_whitelabel_clients WHERE affiliate_id=$1 ORDER BY ID DESC;"
                    res = await connection.fetch(q, self.current_user)
                    self.settings['log'].info(" ## DB_CALL: Gathering Clients info")
            client_data = [[int(data['id']), data['domain'], data['fqdn']] for data in res]
            data = {'client_data': client_data}
            return self.write_api_response(data)

        elif self.get_argument('client_detail', None) is not None:
            client_id = int(self.get_argument('client_id'))
            keys = ('name_brand', 'contact_no', 'contact_email')
            async with self.settings['pool'].acquire() as connection:
                async with connection.transaction():
                    q = '''
                        SELECT meta_key, meta_value
                        FROM eg_whitelabel_client_meta
                        WHERE meta_key = ANY($1::text[]) AND client_id = $2;
                        '''
                    res = await connection.fetch(q, keys, client_id)
                    self.settings['log'].info(" ## DB_CALL: Gathering Clients Meta Info")
            data = {x['meta_key']: x['meta_value'] for x in res}
            return self.write_api_response(data)

        elif self.get_argument('coupons', None) is not None:
            client_id = int(self.get_argument('client_id'))
            async with self.settings['pool'].acquire() as connection:
                async with connection.transaction():
                    q = '''
                        SELECT CG.ID, CG.group_name, CG.group_code, AC.active_count, TC.total_count
                        FROM eg_coupon_groups AS CG
                        INNER JOIN (
                            SELECT coupongroup_id , COUNT(coupongroup_id) AS total_count
                            FROM eg_%s_coupons
                            GROUP BY coupongroup_id
                        ) AS TC
                        ON TC.coupongroup_id = CG.ID
                        INNER JOIN (
                            SELECT coupongroup_id , COUNT(coupongroup_id) AS active_count
                            FROM eg_%s_coupons
                            WHERE activation_count < total_issueable
                            AND expiry_date > now() AT TIME ZONE 'UTC'
                            GROUP BY coupongroup_id
                        ) AS AC
                        ON AC.coupongroup_id = CG.ID;
                        ''' % (client_id, client_id)
                    insight = await connection.fetch(q)
                    self.settings['log'].info(" ## DB_CALL: Gathering coupon insights")
            data = [[ins['group_name'], ins['group_code'], ins['total_count']-ins['active_count'], ins['active_count'], ins['total_count']] for ins in insight]
            return self.write_api_response(data)

        elif self.get_argument('show_graph', None) is not None:
            client_id = int(self.get_argument('client_id'))
            async with self.settings['pool'].acquire() as connection:
                async with connection.transaction():
                    q = '''
                    SELECT PT.amount, PT.date_created
                    FROM eg_%s_payment_transactions AS PT
                    ORDER BY PT.date_created DESC;
                    ''' % ( client_id )
                    res = await connection.fetch(q)
                    self.settings['log'].info(" ## DB_CALL: Gathering payment data")
            data = [ [ int(data['amount']), str(data['date_created']) ] for data in res]
            return self.write_api_response(data)
